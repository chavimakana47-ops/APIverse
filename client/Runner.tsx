// Builds example requests and shows the status and body returned by a mock endpoint.
import { Sharing } from "./Sharing";
import { useState } from "react";
import { Copy, Send, ArrowUpRight } from "lucide-react";
const examples: Record<string, unknown> = {
  Name: "Alex Lee",
  Email: "alex@example.com",
  Integer: 10,
  Decimal: 25.5,
  Date: "2026-01-01",
  Text: "Sample",
  Status: "Pending",
  Boolean: true,
};
const methods = ["GET", "POST", "PUT", "PATCH", "DELETE"];
export function Runner({
  project: p,
  base,
}: {
  project: import("./main").Project;
  base: string;
}) {
  const [target, choose] = useState(p.entities[0].name);
  const [method, change] = useState("GET"),
    [id, identify] = useState("1");
  const [response, show] = useState(""),
    [result, status] = useState(""),
    [busy, wait] = useState(false),
    [copied, copy] = useState(false);
  const paths = [
    ...p.links,
    ...p.links
      .filter(
        (l) =>
          l.kind === "M:N" &&
          !p.links.some((x) => x.source === l.target && x.target === l.source),
      )
      .map((l) => ({ ...l, source: l.target, target: l.source })),
  ];
  function sample(table: string) {
    const row = Object.fromEntries(
      p.entities
        .find((t) => t.name === table)!
        .fields.map((f) => [
          f.name,
          f.default ??
            f.choices?.[0] ??
            f.min ??
            (f.max !== undefined ? Math.min(f.max, 10) : examples[f.type]),
        ]),
    );
    for (const l of p.links)
      if (l.target === table) row[l.key] = l.kind === "M:N" ? [1] : 1;
    return JSON.stringify(row, null, 2);
  }
  const [body, write] = useState(() => sample(target));
  const [table, child] = target.split("/");
  const url =
    location.origin +
    base +
    table +
    (method !== "POST" && id ? "/" + id : "") +
    (child ? "/" + child : "");
  const hasBody = ["POST", "PATCH", "PUT"].includes(method);
  function reset() {
    show("");
    status("");
    copy(false);
  }
  async function send() {
    if (
      method === "DELETE" &&
      !confirm("Delete " + table + " record " + id + "?")
    )
      return;
    reset();
    wait(true);
    try {
      const start = performance.now();
      const res = await fetch(
        url,
        hasBody
          ? { method, headers: { "Content-Type": "application/json" }, body }
          : { method },
      );
      const text = await res.text();
      status(
        res.status +
          " " +
          res.statusText +
          " · " +
          Math.round(performance.now() - start) +
          " ms",
      );
      if (!text) show("No content");
      else {
        try {
          show(JSON.stringify(JSON.parse(text), null, 2));
        } catch {
          show(text);
        }
      }
    } catch (e) {
      show(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="runner">
      <Sharing key={p.id} id={p.id!} table={table} />
      <div className="bar">
        <select
          disabled={busy}
          aria-label="Method"
          value={method}
          onChange={(e) => {
            reset();
            change(e.target.value);
            if (!id) identify("1");
          }}
        >
          {(child ? ["GET"] : methods).map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <select
          disabled={busy}
          aria-label="Resource"
          value={target}
          onChange={(e) => {
            const t = e.target.value;
            reset();
            choose(t);
            identify("1");
            write(sample(t.split("/")[0]));
            if (t.includes("/")) change("GET");
          }}
        >
          {p.entities.map((t) => (
            <option key={t.name}>{t.name}</option>
          ))}
          {paths.map((l) => (
            <option
              key={l.source + "/" + l.target}
              value={l.source + "/" + l.target}
            >
              {l.source} → {l.target}
            </option>
          ))}
        </select>
        {method !== "POST" && (
          <input
            disabled={busy}
            aria-label="Record ID"
            placeholder="All IDs"
            value={id}
            onChange={(e) => {
              reset();
              identify(e.target.value.replace(/\D/g, ""));
            }}
          />
        )}
        <button
          className="primary push"
          disabled={busy || (!id && (method !== "GET" || !!child))}
          onClick={send}
        >
          <Send />
          {busy ? "Sending…" : "Send request"}
        </button>
      </div>
      <div className="url">
        <code>{url}</code>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              copy(true);
            } catch {
              show("Select the URL to copy it manually.");
            }
          }}
        >
          <Copy />
          {copied ? "Copied" : "Copy URL"}
        </button>
      </div>
      {hasBody && (
        <>
          <p>JSON body · Changes are saved to your workspace dataset.</p>
          <textarea
            aria-label="JSON body"
            disabled={busy}
            value={body}
            onChange={(e) => {
              reset();
              write(e.target.value);
            }}
          />
        </>
      )}
      {method === "GET" && !child && <p>Clear the ID to fetch all records.</p>}
      <div className="response">
        <header>
          Response{" "}
          <strong
            style={{
              color: result.startsWith("2") ? "var(--ivory)" : "var(--sand)",
            }}
          >
            {result}
          </strong>
        </header>
        <pre>{response || "Send a request to inspect the response."}</pre>
      </div>
      <h3>Quick links · GET</h3>
      {p.entities
        .flatMap((t) => [
          t.name,
          t.name + "/1",
          ...paths
            .filter((l) => l.source === t.name)
            .map((l) => t.name + "/1/" + l.target),
        ])
        .map((path) => (
          <a key={path} href={base + path} target="_blank" rel="noreferrer">
            <b>GET</b>
            {base + path}
            <ArrowUpRight />
          </a>
        ))}
    </div>
  );
}
