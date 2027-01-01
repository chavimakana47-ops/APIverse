// Checks invalid inputs and simulates failed or slow reads in separate modes.
import { useState } from "react";
import type { Project } from "./main";
import { Zap } from "lucide-react";
type Result = {
  name: string;
  expected: number | string;
  actual: number | string;
  input?: string;
  detail: string;
};
export function Chaos({
  project: p,
  base,
}: {
  project: Project;
  base: string;
}) {
  const [table, pick] = useState(p.entities[0].name),
    [mode, select] = useState("validate"),
    [fault, choose] = useState("503"),
    [rate, setRate] = useState(100),
    [count, setCount] = useState(3);
  const [results, report] = useState<Result[]>([]),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  const fields = p.entities.find((t) => t.name === table)!.fields;
  const [key, field] = useState(fields[0]?.name ?? "");
  const f = fields.find((f) => f.name === key);
  const validation = mode === "validate";
  function clear() {
    report([]);
    warn("");
  }
  async function run() {
    clear();
    wait(true);
    try {
      if (validation) {
        const read = await fetch("/editor/projects/" + p.id + "/rows/" + table);
        if (!read.ok) throw Error("Could not read the selected table.");
        const rows = await read.json();
        if (!rows.length) throw Error("Add a record before running checks.");
        const { id, ...body } = rows[0];
        async function check(
          name: string,
          expected: number,
          input: Record<string, unknown>,
        ) {
          const res = await fetch("/editor/projects/" + p.id + "/check", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Editor": "local",
            },
            body: JSON.stringify({ id, table, body: input }),
          });
          const data = await res.json();
          report((old) => [
            ...old,
            {
              name,
              expected,
              actual: res.status,
              input: JSON.stringify(input, null, 2),
              detail: data.message ?? "Accepted on a temporary copy",
            },
          ]);
        }
        await check("Original row #" + id, 200, body);
        await check("Unknown field", 422, { ...body, "!extra": true });
        if (f) {
          const missing = { ...body };
          delete missing[key];
          const conflict =
            f.unique &&
            f.default !== undefined &&
            rows.slice(1).some((r: any) => r[key] === f.default);
          await check(
            "Missing " + key,
            conflict
              ? 409
              : f.required === false || f.default !== undefined
                ? 200
                : 422,
            missing,
          );
          await check("Null " + key, f.nullable ? 200 : 422, {
            ...body,
            [key]: null,
          });
          await check("Wrong type", 422, { ...body, [key]: {} });
          if (f.min !== undefined)
            await check("Below minimum", 422, { ...body, [key]: f.min - 1 });
          if (f.max !== undefined)
            await check("Above maximum", 422, { ...body, [key]: f.max + 1 });
          const other = rows.slice(1).find((r: any) => r[key] != null);
          if (f.unique && other)
            await check("Duplicate " + key, 409, {
              ...body,
              [key]: other[key],
            });
        }
        for (const l of p.links.filter((l) => l.target === table))
          await check("Broken " + l.key, 422, {
            ...body,
            [l.key]: l.kind === "M:N" ? [-1] : -1,
          });
      } else {
        for (let i = 0; i < count; i++) {
          const inject = Math.random() * 100 < rate;
          const timeout = inject && fault === "timeout";
          const start = performance.now();
          const signal = AbortSignal.timeout(timeout ? 400 : 15000);
          let actual: number | string;
          try {
            const res = await fetch(base + table, {
              headers: inject ? { "X-Apify-Fault": fault } : {},
              signal,
            });
            actual = res.status;
            await res.body?.cancel();
          } catch (e) {
            if (!signal.aborted) throw e;
            actual = "Timeout";
          }
          report((old) => [
            ...old,
            {
              name:
                "#" +
                (i + 1) +
                " · " +
                (inject ? "Injected " + fault : "Normal read"),
              expected: timeout
                ? "Timeout"
                : inject && fault !== "delay"
                  ? Number(fault)
                  : 200,
              actual,
              detail: Math.round(performance.now() - start) + " ms",
            },
          ]);
        }
      }
    } catch (e) {
      warn(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="chaos">
      <fieldset disabled={busy} onChange={clear}>
        <div className="bar">
          <label>
            Table
            <select
              value={table}
              onChange={(e) => {
                pick(e.target.value);
                field(
                  p.entities.find((t) => t.name === e.target.value)?.fields[0]
                    ?.name ?? "",
                );
              }}
            >
              {p.entities.map((t) => (
                <option key={t.name}>{t.name}</option>
              ))}
            </select>
          </label>
          <label>
            Test mode
            <select value={mode} onChange={(e) => select(e.target.value)}>
              <option value="validate">Input validation</option>
              <option value="inject">Response simulation</option>
            </select>
          </label>
          {validation ? (
            fields.length > 0 && (
              <label>
                Field
                <select value={key} onChange={(e) => field(e.target.value)}>
                  {fields.map((f) => (
                    <option key={f.name}>{f.name}</option>
                  ))}
                </select>
              </label>
            )
          ) : (
            <>
              <label>
                Fault
                <select value={fault} onChange={(e) => choose(e.target.value)}>
                  <option value="503">503 Unavailable</option>
                  <option value="500">500 Server error</option>
                  <option value="delay">Delay 1.2 s</option>
                  <option value="timeout">Timeout after 400 ms</option>
                </select>
              </label>
              <label>
                Chance · {rate}%
                <input
                  type="range"
                  value={rate}
                  onChange={(e) => setRate(+e.target.value)}
                />
              </label>
              <label>
                Requests
                <select
                  value={count}
                  onChange={(e) => setCount(+e.target.value)}
                >
                  {[1, 3, 5, 10].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          <button className="primary" onClick={run}>
            <Zap />
            {busy ? "Running…" : validation ? "Run checks" : "Simulate"}
          </button>
        </div>
      </fieldset>
      <p>
        {validation
          ? "Checks run against copies of the first record. Saved data stays unchanged."
          : "Only these GET requests receive faults. Simulated results are excluded from validation scores."}
      </p>
      {error && <p role="alert">{error}</p>}
      {results.length > 0 && (
        <>
          <h3>
            {validation
              ? results.filter((r) => r.actual === r.expected).length +
                " of " +
                results.length +
                " checks passed"
              : results.length + " simulated requests"}
          </h3>
          <table>
            <thead>
              <tr>
                {["Case", "Expected", "Actual", "Result", "Details"].map(
                  (h) => (
                    <th key={h}>{h}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {results.map((r, i) => (
                <tr key={i}>
                  <td>{r.name}</td>
                  <td>{r.expected}</td>
                  <td>{r.actual}</td>
                  <td>
                    <b>
                      {r.actual !== r.expected
                        ? "Mismatch"
                        : validation
                          ? "Pass"
                          : "Simulated"}
                    </b>
                  </td>
                  <td>
                    {r.detail}
                    {r.input && (
                      <details>
                        <summary>View input</summary>
                        <pre>{r.input}</pre>
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
