// Configures GET responses, saves scenarios and displays test results.
import { useEffect, useState } from "react";
import type { Project } from "./main";
import { Play, Pencil, Trash2, Plus, Check } from "lucide-react";

type Rule = {
  table: string;
  scope: string;
  fields: string[];
  wrap: string;
  status: number;
};
type Scenario = {
  id?: string;
  name: string;
  method: string;
  table: string;
  record: string;
  expected: number;
  path: string;
  input?: unknown;
};
type Run = Scenario & {
  actual: number;
  passed: boolean;
  detail: string;
  time: number;
  ms: number;
};
type State = { rules: Rule[]; cases: Scenario[]; runs: Run[] };
const pages = ["Responses", "Scenarios", "Analytics"];
const methods = ["GET", "POST", "PUT", "PATCH", "DELETE"];
function columns(p: Project, table: string) {
  return [
    "id",
    ...p.entities.find((e) => e.name === table)!.fields.map((f) => f.name),
    ...p.links.filter((l) => l.target === table).map((l) => l.key),
  ];
}
export function Studio({ project: p }: { project: Project }) {
  const root = "/editor/projects/" + p.id;
  const first = p.entities[0].name;
  const [state, set] = useState<State>({ rules: [], cases: [], runs: [] });
  const [page, go] = useState(0),
    [busy, wait] = useState(true),
    [error, warn] = useState(""),
    [notice, note] = useState("");
  const [rows, fill] = useState<Record<string, unknown>[]>([]);
  const defaults = (table: string, scope: string) => ({
    table,
    scope,
    fields: columns(p, table),
    wrap: "",
    status: 200,
  });
  const [rule, edit] = useState<Rule>(defaults(first, "list"));
  const blank: Scenario = {
    name: "",
    method: "GET",
    table: first,
    record: "",
    expected: 200,
    path: "",
  };
  const [c, draft] = useState<Scenario>(blank),
    [body, write] = useState("{}");
  function change(s: Scenario) {
    draft(s);
    write(JSON.stringify(s.input ?? {}, null, 2));
  }
  function reset() {
    warn("");
    note("");
  }
  async function action(action?: string, item?: unknown, id?: string) {
    reset();
    wait(true);
    try {
      const res = await fetch(
        root + "/studio",
        action
          ? {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Editor": "local",
              },
              body: JSON.stringify({ action, item, id }),
            }
          : {},
      );
      if (!res.headers.get("content-type")?.includes("application/json"))
        throw Error("Studio unavailable. Retry shortly.");
      const data: State & { message?: string } = await res.json();
      if (!res.ok) throw Error(data.message || "Unable to save changes.");
      set(data);
      if (!action)
        edit(
          data.rules.find((r) => r.table === first && r.scope === "list") ??
            defaults(first, "list"),
        );
      if (action === "run") go(2);
      if (action === "save") {
        change(blank);
        note("Scenario saved.");
      }
      if (action === "remove" && id === c.id) change(blank);
      if (action === "reset") {
        edit(defaults(rule.table, rule.scope));
        note("Default response restored.");
      }
      if (action === "apply")
        note("Response published. Open Endpoints to try it.");
    } catch (e) {
      warn(String(e));
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    action();
  }, []);
  useEffect(() => {
    let active = true;
    fill([]);
    fetch(root + "/rows/" + rule.table)
      .then(async (res) => {
        if (!res.ok) throw Error("Could not load preview");
        return res.json();
      })
      .then((data) => {
        if (active) fill(data);
      })
      .catch((e) => {
        if (active) warn(String(e));
      });
    return () => {
      active = false;
    };
  }, [rule.table]);
  function select(table: string, scope: string) {
    reset();
    edit(
      state.rules.find((r) => r.table === table && r.scope === scope) ??
        defaults(table, scope),
    );
  }
  const fields = columns(p, rule.table);
  const sample = rows
    .slice(0, 2)
    .map((row) =>
      Object.fromEntries(
        rule.fields
          .filter((k) => Object.hasOwn(row, k))
          .map((k) => [k, row[k]]),
      ),
    );
  const response = rule.scope === "list" ? sample : sample[0];
  const noBody = rule.status === 204;
  const needsBody = ["POST", "PUT", "PATCH"].includes(c.method);
  const passed = state.runs.filter((r) => r.passed).length;
  const total = state.runs.length;
  const tableOptions = p.entities.map((e) => (
    <option key={e.name}>{e.name}</option>
  ));
  return (
    <div className="studio">
      <nav>
        {pages.map((title, i) => (
          <button
            key={title}
            disabled={busy}
            aria-pressed={page === i}
            onClick={() => {
              reset();
              go(i);
            }}
          >
            {title}
          </button>
        ))}
      </nav>
      {error && <p role="alert">{error}</p>}
      {notice && (
        <p role="status">
          <Check />
          {notice}
        </p>
      )}
      <fieldset disabled={busy}>
        {page === 0 ? (
          <div className="studioGrid">
            <div className="sheet">
              <h3>Response builder</h3>
              <p>Shape the JSON your frontend receives.</p>
              <section>
                <label>
                  Resource
                  <select
                    value={rule.table}
                    onChange={(e) => select(e.target.value, rule.scope)}
                  >
                    {tableOptions}
                  </select>
                </label>
                <label>
                  GET route
                  <select
                    value={rule.scope}
                    onChange={(e) => select(rule.table, e.target.value)}
                  >
                    <option value="list">Collection</option>
                    <option value="item">Single record</option>
                  </select>
                </label>
              </section>
              <section>
                <label>
                  HTTP status
                  <select
                    value={rule.status}
                    onChange={(e) => edit({ ...rule, status: +e.target.value })}
                  >
                    {[200, 202, 204].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Envelope key
                  <input
                    placeholder="Optional, e.g. data"
                    disabled={noBody}
                    value={noBody ? "" : rule.wrap}
                    onChange={(e) => edit({ ...rule, wrap: e.target.value })}
                  />
                </label>
              </section>
              {!noBody && (
                <>
                  <h4>Returned fields</h4>
                  <div className="choices">
                    {fields.map((k) => (
                      <label key={k}>
                        <input
                          type="checkbox"
                          checked={rule.fields.includes(k)}
                          onChange={(e) =>
                            edit({
                              ...rule,
                              fields: e.target.checked
                                ? [...rule.fields, k]
                                : rule.fields.filter((x) => x !== k),
                            })
                          }
                        />
                        {k}
                      </label>
                    ))}
                  </div>
                </>
              )}
              <section>
                <button
                  className="primary"
                  disabled={!noBody && !rule.fields.length}
                  onClick={() =>
                    action(
                      "apply",
                      noBody ? { ...rule, fields: [], wrap: "" } : rule,
                    )
                  }
                >
                  Apply response
                </button>
                <button onClick={() => action("reset", rule)}>
                  Restore default
                </button>
              </section>
            </div>
            <div>
              <div className="response">
                <header>
                  GET /api/{p.id}/{rule.table}
                  {rule.scope === "item" ? "/:id" : ""}
                  <strong>{rule.status}</strong>
                </header>
                <pre>
                  {noBody
                    ? "No content"
                    : response === undefined
                      ? "No sample record"
                      : JSON.stringify(
                          rule.wrap ? { [rule.wrap]: response } : response,
                          null,
                          2,
                        )}
                </pre>
              </div>
              <p>Preview shows up to two records. Saved rows stay unchanged.</p>
              <button
                className="try"
                onClick={() => {
                  reset();
                  change({
                    ...blank,
                    table: rule.table,
                    name: "Check " + rule.table + " " + rule.scope,
                    record:
                      rule.scope === "list" ? "" : String(rows[0]?.id ?? 1),
                    expected: rule.status,
                    path: noBody ? "" : rule.wrap,
                  });
                  go(1);
                }}
              >
                <Plus />
                Create scenario from preview
              </button>
              <h4>Active responses</h4>
              {state.rules.length === 0 ? (
                <p>All routes use their defaults.</p>
              ) : (
                state.rules.map((r) => (
                  <button
                    className="try"
                    key={r.table + r.scope}
                    onClick={() => select(r.table, r.scope)}
                  >
                    GET {r.table} · {r.scope} · {r.status}
                  </button>
                ))
              )}
            </div>
          </div>
        ) : page === 1 ? (
          <div className="studioGrid">
            <div className="sheet">
              <h3>{c.id ? "Edit scenario" : "New scenario"}</h3>
              <p>Each run starts with a fresh copy of your records.</p>
              <label>
                Scenario name
                <input
                  maxLength={70}
                  value={c.name}
                  placeholder="Reject invalid orders"
                  onChange={(e) => draft({ ...c, name: e.target.value })}
                />
              </label>
              <section>
                <label>
                  Method
                  <select
                    value={c.method}
                    onChange={(e) => {
                      const method = e.target.value;
                      draft({
                        ...c,
                        method,
                        record: ["GET", "POST"].includes(method) ? "" : "1",
                        expected:
                          method === "POST"
                            ? 201
                            : method === "DELETE"
                              ? 204
                              : 200,
                      });
                    }}
                  >
                    {methods.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Table
                  <select
                    value={c.table}
                    onChange={(e) => draft({ ...c, table: e.target.value })}
                  >
                    {tableOptions}
                  </select>
                </label>
              </section>
              <section>
                {c.method !== "POST" && (
                  <label>
                    Record ID
                    <input
                      placeholder={c.method === "GET" ? "All rows" : "Required"}
                      value={c.record}
                      onChange={(e) =>
                        draft({
                          ...c,
                          record: e.target.value.replace(/\D/g, ""),
                        })
                      }
                    />
                  </label>
                )}
                <label>
                  Expected status
                  <input
                    type="number"
                    value={c.expected || ""}
                    onChange={(e) => draft({ ...c, expected: +e.target.value })}
                  />
                </label>
              </section>
              {needsBody && (
                <label>
                  Request JSON
                  <textarea
                    rows={5}
                    value={body}
                    onChange={(e) => write(e.target.value)}
                  />
                </label>
              )}
              <label>
                Required response path
                <input
                  placeholder="Optional, e.g. data.0.id"
                  value={c.path}
                  onChange={(e) => draft({ ...c, path: e.target.value })}
                />
              </label>
              <section>
                <button
                  className="primary"
                  onClick={() => {
                    try {
                      action(
                        "save",
                        {
                          ...c,
                          input: needsBody ? JSON.parse(body) : undefined,
                        },
                        c.id,
                      );
                    } catch {
                      warn("Enter valid JSON.");
                    }
                  }}
                >
                  Save scenario
                </button>
                {c.id && <button onClick={() => change(blank)}>Cancel</button>}
              </section>
            </div>
            <div>
              <header>
                <h3>Saved · {state.cases.length}</h3>
                <button
                  className="primary push"
                  disabled={!state.cases.length}
                  onClick={() => action("run")}
                >
                  <Play />
                  Run all
                </button>
              </header>
              {state.cases.length === 0 && (
                <p>Save your first scenario to run it here.</p>
              )}
              {state.cases.map((s) => (
                <div key={s.id} className="case">
                  <strong>{s.name}</strong>
                  <p>
                    {s.method} /{s.table}
                    {s.record && "/" + s.record} · Expect {s.expected}{" "}
                    {s.path && " · " + s.path}
                  </p>
                  <section>
                    <button onClick={() => action("run", null, s.id)}>
                      <Play />
                      Run
                    </button>
                    <button
                      aria-label={"Edit " + s.name}
                      onClick={() => {
                        reset();
                        change(s);
                      }}
                    >
                      <Pencil />
                    </button>
                    <button
                      aria-label={"Delete " + s.name}
                      onClick={() => {
                        if (confirm("Remove this scenario?"))
                          action("remove", null, s.id);
                      }}
                    >
                      <Trash2 />
                    </button>
                  </section>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            <h3>Scenario results</h3>
            <p>
              Last 100 checks, newest first. Timings measure server processing
              only. Chaos simulations are excluded.
            </p>
            <div className="stats">
              {[
                ["Checks", total],
                ["Passed", passed],
                ["Failed", total - passed],
                [
                  "Pass rate",
                  total ? Math.round((passed * 100) / total) + "%" : "—",
                ],
              ].map(([k, v]) => (
                <div key={k}>
                  {k}
                  <strong>{v}</strong>
                </div>
              ))}
            </div>
            {total ? (
              <>
                <div className="timeline">
                  {state.runs
                    .slice(0, 40)
                    .reverse()
                    .map((r, i) => (
                      <span
                        key={i}
                        title={r.name + " · " + r.actual}
                        className={r.passed ? "passed" : "failed"}
                      />
                    ))}
                </div>
                <p>Recent checks · blue passed, terracotta failed</p>
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        {[
                          "Scenario",
                          "Expected",
                          "Actual",
                          "Result",
                          "Time",
                          "Run date",
                        ].map((k) => (
                          <th key={k}>{k}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {state.runs.map((r, i) => (
                        <tr key={i}>
                          <td>
                            {r.name}
                            <p>
                              {r.method} /{r.table}
                              {r.record && "/" + r.record}
                            </p>
                          </td>
                          <td>{r.expected}</td>
                          <td>{r.actual}</td>
                          <td>
                            <strong>{r.passed ? "Pass" : "Fail"}</strong>
                            <p>{r.detail}</p>
                          </td>
                          <td>{r.ms} ms</td>
                          <td>{new Date(r.time).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <button className="try" onClick={() => go(1)}>
                Set up a scenario
              </button>
            )}
          </>
        )}
      </fieldset>
    </div>
  );
}
