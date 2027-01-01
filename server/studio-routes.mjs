// Applies response rules and evaluates saved scenarios against isolated copies of the data.
import { mutate } from "./writes.mjs";
import { randomUUID } from "node:crypto";

const empty = () => ({ rules: [], cases: [], runs: [] });
function columns(schema, table) {
  const entity = schema.entities.find((t) => t.name === table);
  if (!entity) return [];
  return [
    "id",
    ...entity.fields.map((f) => f.name),
    ...schema.links.filter((l) => l.target === table).map((l) => l.key),
  ];
}
function validRule(schema, r) {
  const keys = columns(schema, r.table);
  return (
    keys.length &&
    ["list", "item"].includes(r.scope) &&
    [200, 202, 204].includes(r.status) &&
    typeof r.wrap === "string" &&
    (!r.wrap || /^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(r.wrap)) &&
    Array.isArray(r.fields) &&
    new Set(r.fields).size === r.fields.length &&
    r.fields.every((k) => keys.includes(k)) &&
    (r.status === 204 ? !r.wrap && !r.fields.length : r.fields.length > 0)
  );
}
export function retainStudio(previous, schema) {
  const state = previous?.studio ?? empty();
  return { ...state, rules: state.rules.filter((r) => validRule(schema, r)) };
}
export function readRecord(schema, data, table, id) {
  const rows = data[table];
  const row = id ? rows.find((r) => String(r.id) === id) : rows;
  if (!row) return { status: 404, result: { message: "Resource not found" } };
  const rule = schema.studio?.rules.find(
    (r) => r.table === table && r.scope === (id ? "item" : "list"),
  );
  if (!rule) return { status: 200, result: row };
  if (rule.status === 204) return { status: 204 };
  const pick = (v) =>
    Object.fromEntries(
      rule.fields.filter((k) => Object.hasOwn(v, k)).map((k) => [k, v[k]]),
    );
  const result = id ? pick(row) : row.map(pick);
  return {
    status: rule.status,
    result: rule.wrap ? { [rule.wrap]: result } : result,
  };
}
function execute(c, schema, dataset) {
  const data = JSON.parse(dataset);
  const start = performance.now();
  const { status, result } = !Object.hasOwn(data, c.table)
    ? { status: 404, result: { message: "Table removed" } }
    : c.method === "GET"
      ? readRecord(schema, data, c.table, c.record)
      : mutate(
          {
            method: c.method,
            params: { table: c.table, id: c.record },
            body: c.input,
          },
          schema,
          data,
        );
  const path = c.path.split(".");
  let value = result;
  if (c.path)
    for (const k of path)
      value = value != null && Object.hasOwn(value, k) ? value[k] : undefined;
  const hasKey = !c.path || value !== undefined;
  return {
    name: c.name,
    method: c.method,
    table: c.table,
    record: c.record,
    expected: c.expected,
    actual: status,
    passed: status === c.expected && hasKey && Object.hasOwn(data, c.table),
    detail: !hasKey ? "Missing " + c.path : (result?.message ?? ""),
    time: Date.now(),
    ms: Math.round((performance.now() - start) * 100) / 100,
  };
}

export function studioRoutes(app, store) {
  app.get("/editor/projects/:id/rows/:table", async (req, reply) => {
    const p = store.get(req.params.id);
    if (p) {
      const data = JSON.parse(p.dataset);
      if (Object.hasOwn(data, req.params.table)) return data[req.params.table];
    }
    return reply.code(404).send({ message: "Table not found" });
  });
  app.get("/editor/projects/:id/studio", async (req, reply) => {
    const p = store.get(req.params.id);
    return p
      ? (JSON.parse(p.schema).studio ?? empty())
      : reply.code(404).send({ message: "Project not found" });
  });
  app.post("/editor/projects/:id/studio", async (req, reply) => {
    const p = store.get(req.params.id);
    if (!p) return reply.code(404).send({ message: "Project not found" });
    const schema = JSON.parse(p.schema);
    const state = (schema.studio ??= empty());
    const { action, item, id } = req.body ?? {};
    const fail = (message) => reply.code(422).send({ message });
    if (action === "apply" || action === "reset") {
      if (!item || !columns(schema, item.table).length)
        return fail("Select a table.");
      if (action === "apply" && !validRule(schema, item))
        return fail(
          "Choose valid fields and a valid envelope. A 204 response must have no body.",
        );
      state.rules = state.rules.filter(
        (r) => r.table !== item.table || r.scope !== item.scope,
      );
      if (action === "apply") {
        const { table, scope, status, wrap, fields } = item;
        state.rules.push({ table, scope, status, wrap, fields });
      }
    } else if (action === "save") {
      const { name, table, method, record, input, expected, path } = item ?? {};
      if (
        typeof name !== "string" ||
        !name.trim() ||
        name.length > 70 ||
        !columns(schema, table).length ||
        !["GET", "POST", "PUT", "PATCH", "DELETE"].includes(method) ||
        typeof record !== "string" ||
        (method === "POST"
          ? record !== ""
          : !(method === "GET" && !record) && !/^\d{1,15}$/.test(record)) ||
        !Number.isInteger(expected) ||
        expected < 100 ||
        expected > 599 ||
        typeof path !== "string" ||
        path.length > 100 ||
        JSON.stringify(item).length > 8000
      )
        return fail(
          "Check the scenario name, table, ID, expected status and input size.",
        );
      const idx = state.cases.findIndex((c) => c.id === id);
      if (id && idx < 0) return fail("Scenario no longer exists.");
      if (idx < 0 && state.cases.length >= 30)
        return fail("Keep up to 30 scenarios per project.");
      const c = {
        id: id || randomUUID(),
        name: name.trim(),
        table,
        method,
        record,
        input,
        expected,
        path,
      };
      if (idx < 0) state.cases.push(c);
      else state.cases[idx] = c;
    } else if (action === "remove" && id)
      state.cases = state.cases.filter((c) => c.id !== id);
    else if (action === "run") {
      const cases = state.cases.filter((c) => !id || c.id === id);
      if (!cases.length) return fail("Save a scenario first.");
      state.runs = [
        ...cases.map((c) => execute(c, schema, p.dataset)),
        ...state.runs,
      ].slice(0, 100);
    } else return fail("Unknown action.");
    store.save(p.id, [p.name, JSON.stringify(schema), p.dataset]);
    return state;
  });
}
