// Manages projects, guest copies and sign-in on the hosted site.
import { useState, useEffect } from "react";
import {
  Copy,
  Folder,
  Trash2,
  Pencil,
  RotateCcw,
  KeyRound,
  ArrowRight,
  LogOut,
} from "lucide-react";
const providerName: Record<string, string> = {
  google: "Google",
  github: "GitHub",
  apple: "Apple",
  passkey: "passkey",
};
type Item = {
  id: number;
  name: string;
  rows: number;
  tables: number;
  links: number;
  checks: number;
  shared: boolean;
  updated: number;
  removed: boolean;
};
type List = { items: Item[]; guests: { id: number; name: string }[] };
type User = { name?: string; providers: string[]; method?: string };
export async function send(url: string, body?: unknown) {
  const res = await fetch(
    url,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Editor": "local" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  if (!res.headers.get("content-type")?.includes("application/json"))
    throw Error("Workspace unavailable. Please reload.");
  const value = await res.json();
  if (!res.ok) throw Error(value.message || "Request failed");
  return value;
}
export const hosted = location.hostname === "apify-five.vercel.app";
export function Dashboard({
  open,
  discard,
  current,
  user,
}: {
  open: (id: number) => void;
  discard: () => boolean;
  current?: number;
  user: User;
}) {
  const [data, set] = useState<List>({ items: [], guests: [] }),
    [busy, wait] = useState(true),
    [error, warn] = useState(
      location.search.includes("signin=failed")
        ? "Sign-in failed. Please retry."
        : "",
    );
  const [trash, toggle] = useState(false),
    [query, search] = useState("");
  const active = data.items.filter((p) => !p.removed);
  const shown = data.items
    .filter(
      (p) =>
        p.removed === trash &&
        p.name.toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) => (b.updated || 0) - (a.updated || 0));
  async function run(fn: () => Promise<void>) {
    wait(true);
    try {
      await fn();
    } catch (e) {
      warn(e instanceof Error ? e.message : "Please retry.");
    } finally {
      wait(false);
    }
  }
  async function load() {
    set(await send("/editor/dashboard"));
  }
  useEffect(() => {
    run(load);
  }, []);
  function change(action: string, item: { id: number; name: string }) {
    warn("");
    const refresh = item.id === current && ["trash", "rename"].includes(action);
    if (refresh && !discard()) return;
    if (
      action === "trash" &&
      !confirm(
        "Move " +
          item.name +
          " to Trash? Shared keys will be revoked. You can restore the project later.",
      )
    )
      return;
    const name = ["copy", "rename", "import"].includes(action)
      ? prompt("Project name", item.name + (action === "copy" ? " copy" : ""))
      : undefined;
    if (name === null) return;
    run(async () => {
      await send("/editor/dashboard", { action, id: item.id, name });
      if (refresh) location.assign("/?projects=1");
      else await load();
    });
  }
  function sign(method: string) {
    if (!discard()) return;
    warn("");
    run(async () => {
      const url = "/editor/auth/" + method;
      if (method === "logout") await send(url, {});
      else {
        const opts = await send(url + "/begin", {});
        if (opts.url) {
          location.assign(opts.url);
          return;
        }
        const { startRegistration, startAuthentication } =
          await import("@simplewebauthn/browser");
        const response =
          method === "create"
            ? await startRegistration({ optionsJSON: opts })
            : await startAuthentication({ optionsJSON: opts });
        await send(url + "/finish", response);
      }
      location.assign("/?projects=1&authChanged=1");
    });
  }
  return (
    <div className="dashboard">
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={busy}>
        {hosted && (
          <div className="account">
            <div>
              <h3>{user.name || "Sign in to APIverse"}</h3>
              <p>
                {user.name
                  ? "Signed in with " +
                    providerName[user.method ?? ""] +
                    " · Projects sync to this account."
                  : "Use the same sign-in method on each device. Each new passkey creates a separate account."}
              </p>
            </div>
            <section>
              {user.name ? (
                <button onClick={() => sign("logout")}>
                  <LogOut />
                  Sign out
                </button>
              ) : (
                <>
                  {user.providers.map((s) => (
                    <button
                      className={"provider " + s}
                      key={s}
                      onClick={() => sign(s)}
                    >
                      {s === "apple"
                        ? "Sign in with Apple"
                        : "Continue with " + providerName[s]}
                    </button>
                  ))}
                  <button onClick={() => sign("login")}>
                    <KeyRound />
                    Use passkey
                  </button>
                  <button onClick={() => sign("create")}>Create passkey</button>
                </>
              )}
            </section>
          </div>
        )}
        {user.name && data.guests.length > 0 && (
          <details>
            <summary>
              Guest projects on this browser · {data.guests.length}
            </summary>
            <p>
              Copy records and settings into your account. The original stays in
              this browser. Sharing keys stay with the original.
            </p>
            {data.guests.map((p) => (
              <section key={p.id}>
                {p.name}
                <button onClick={() => change("import", p)}>
                  Copy to account
                </button>
              </section>
            ))}
          </details>
        )}
        <div className="stats">
          {[
            ["Projects", active.length],
            ["Tables", active.reduce((n, i) => n + i.tables, 0)],
            ["Records", active.reduce((n, i) => n + i.rows, 0)],
            ["Shared APIs", active.filter((v) => v.shared).length],
          ].map(([k, v]) => (
            <div key={k}>
              {k}
              <strong>{v.toLocaleString()}</strong>
            </div>
          ))}
        </div>
        <header>
          <h3>{trash ? "Trash" : "Recently updated"}</h3>
          <input
            className="push"
            type="search"
            placeholder="Search projects"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <button
            onClick={() => {
              toggle(!trash);
              search("");
            }}
          >
            {trash
              ? "Back to projects"
              : "Trash (" + (data.items.length - active.length) + ")"}
          </button>
        </header>
        {busy && <p role="status">Loading workspace…</p>}
        <div className="projectGrid">
          {shown.map((item) => (
            <div key={item.id} className="projectCard">
              <header>
                <Folder />
                <strong>{item.name}</strong>
                {item.shared && <small>Shared</small>}
              </header>
              <p>
                {item.tables} tables · {item.rows.toLocaleString()} rows ·{" "}
                {item.checks} recent checks
              </p>
              <p>
                {item.updated
                  ? new Date(item.updated).toLocaleString()
                  : "Existing project"}
              </p>
              <section>
                {trash ? (
                  <button onClick={() => change("restore", item)}>
                    <RotateCcw />
                    Restore
                  </button>
                ) : (
                  <>
                    <button className="primary" onClick={() => open(item.id)}>
                      Open
                      <ArrowRight />
                    </button>
                    <button
                      aria-label={"Rename " + item.name}
                      title="Rename"
                      onClick={() => change("rename", item)}
                    >
                      <Pencil />
                    </button>
                    <button
                      aria-label={"Duplicate " + item.name}
                      title="Duplicate"
                      onClick={() => change("copy", item)}
                    >
                      <Copy />
                    </button>
                    <button
                      aria-label={"Trash " + item.name}
                      title="Move to Trash"
                      onClick={() => change("trash", item)}
                    >
                      <Trash2 />
                    </button>
                  </>
                )}
              </section>
            </div>
          ))}
        </div>
        {!busy && !shown.length && (
          <p>
            {query
              ? "No matching projects."
              : trash
                ? "Trash is empty."
                : "Create a project and generate data to save it here."}
          </p>
        )}
      </fieldset>
    </div>
  );
}
