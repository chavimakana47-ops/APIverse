// Lets the project owner create, rotate or revoke a shared API key.
import { useEffect, useState } from "react";
import { Copy, KeyRound, Link2, ShieldCheck } from "lucide-react";

type Access = {
  mode: "off" | "read" | "write";
  ref?: string;
  created?: string;
  key?: string;
};
export function Sharing({ id, table }: { id: number; table: string }) {
  const [access, set] = useState<Access>({ mode: "off" });
  const [mode, choose] = useState("read"),
    [busy, wait] = useState(true),
    [message, notify] = useState(""),
    [error, warn] = useState("");
  const enabled = access.mode !== "off";
  const base = location.origin + "/shared/" + access.ref;
  async function request(action?: "issue" | "revoke") {
    if (
      action &&
      enabled &&
      !confirm(
        action === "issue"
          ? "Replace the current key? Existing clients will lose access."
          : "Revoke access? All clients using this key will lose access.",
      )
    )
      return;
    wait(true);
    notify("");
    warn("");
    try {
      const res = await fetch(
        "/editor/projects/" + id + "/sharing",
        action
          ? {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Editor": "local",
              },
              body: JSON.stringify({ action, mode }),
            }
          : { cache: "no-store" },
      );
      if (!res.headers.get("content-type")?.includes("application/json"))
        throw Error("Sharing is unavailable. Retry shortly.");
      const data = await res.json();
      if (!res.ok) throw Error(data.message);
      set(data);
      choose(data.mode === "write" ? "write" : "read");
      if (action === "revoke") notify("Key revoked. Shared access is off.");
    } catch (e) {
      warn(String(e));
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    request();
  }, [id]);
  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      notify(label + " copied.");
    } catch {
      warn("Clipboard unavailable. Select the value and copy it manually.");
    }
  }
  const example =
    'const response = await fetch("' +
    base +
    "/" +
    table +
    '", {\n  headers: { Authorization: "Bearer " + apiKey }\n});\nif (!response.ok) throw Error(String(response.status));\nconst data = response.status === 204 ? null : await response.json();';
  return (
    <details className="sharing">
      <summary>
        <KeyRound />
        Share API{" "}
        <span>
          {busy
            ? "Loading…"
            : enabled
              ? access.mode === "write"
                ? "Read & write"
                : "Read only"
              : "Off"}
        </span>
      </summary>
      <div className="shareBody">
        <p>
          Give another app access to this project’s mock records. Use synthetic
          data only. Anyone with the key can use all its table routes.
        </p>
        <section>
          <select
            aria-label="Key permissions"
            value={mode}
            disabled={busy}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="read">Read only · GET</option>
            <option value="write">Read & write · CRUD</option>
          </select>
          <button
            disabled={busy}
            className="primary"
            onClick={() => request("issue")}
          >
            <KeyRound />
            {enabled ? "Rotate key" : "Create key"}
          </button>
          {enabled && (
            <button disabled={busy} onClick={() => request("revoke")}>
              Revoke key
            </button>
          )}
        </section>
        {mode === "write" && (
          <p>
            Write access allows creating, editing and deleting live mock
            records. Keep write keys on a trusted server.
          </p>
        )}
        {access.key && (
          <div className="secret">
            <strong>
              Save this key now. It cannot be shown again after leaving
              Endpoints.
            </strong>
            <section>
              <input
                aria-label="New API key"
                type="password"
                readOnly
                value={access.key}
                onFocus={(e) => e.target.select()}
              />
              <button onClick={() => copy(access.key!, "Key")}>
                <Copy />
                Copy key
              </button>
              <button onClick={() => set({ ...access, key: undefined })}>
                Dismiss
              </button>
            </section>
          </div>
        )}
        {message && (
          <section role="status">
            <ShieldCheck />
            {message}
          </section>
        )}
        {error && <p role="alert">{error}</p>}
        {enabled && (
          <>
            <h3>Shared base URL</h3>
            <div className="url">
              <code>{base}</code>
              <button onClick={() => copy(base, "Base URL")}>
                <Link2 />
                Copy base URL
              </button>
            </div>
            <p>
              Append a table path. Send the key in the Authorization header.
              Browser code exposes keys to its users, so use a server proxy for
              private access.
            </p>
            <div className="response">
              <header>
                JavaScript · GET /{table}
                <button onClick={() => copy(example, "Example")}>
                  <Copy />
                  Copy example
                </button>
              </header>
              <pre>{example}</pre>
            </div>
          </>
        )}
      </div>
    </details>
  );
}
