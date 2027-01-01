// Validates changes to mock records and protects relationships during writes and deletes.
import { validField, references } from "./rules.mjs";
export function mutate({ method, params: { table, id }, body }, schema, data) {
  const rows = data[table];
  const error = (status, message) => ({ status, result: { message } });
  const index = Array.isArray(rows)
    ? rows.findIndex((r) => String(r.id) === id)
    : -1;
  if (!Array.isArray(rows) || (id && index < 0))
    return error(404, "Record or table not found");
  const existing = rows[index];
  if (method === "DELETE") {
    for (const l of schema.links)
      if (
        l.source === table &&
        data[l.target].some((r) => references(l, r, existing.id))
      )
        return error(
          409,
          "Referenced by " +
            l.target +
            ". Reassign or delete those records first.",
        );
    rows.splice(index, 1);
    return { status: 204 };
  }
  if (!body || typeof body !== "object" || Array.isArray(body))
    return error(422, "Provide a JSON object");
  const fields = schema.entities.find((e) => e.name === table).fields;
  const links = schema.links.filter((l) => l.target === table);
  const allowed = new Set([
    ...fields.map((f) => f.name),
    ...links.map((l) => l.key),
  ]);
  for (const key of Object.keys(body))
    if (!allowed.has(key))
      return error(422, "Unknown or read-only field: " + key);
  const row = {
    id: existing?.id ?? Math.max(0, ...rows.map((r) => r.id)) + 1,
    ...(method === "PATCH" ? existing : {}),
    ...body,
  };

  for (const f of fields) {
    if (!Object.hasOwn(row, f.name)) {
      if (f.default !== undefined) row[f.name] = f.default;
      else if (f.required === false) continue;
      else return error(422, f.name + " is required");
    }
    const value = row[f.name];
    if (!validField(f, value))
      return error(422, f.name + " violates " + f.type + " rules");
    if (
      f.unique &&
      value !== null &&
      rows.some((r) => r !== existing && r[f.name] === value)
    )
      return error(409, f.name + " must be unique");
  }
  for (const l of links) {
    const ids = l.kind === "M:N" ? row[l.key] : [row[l.key]];
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      ids.length > data[l.source].length ||
      new Set(ids).size !== ids.length
    )
      return error(422, l.key + " needs distinct existing IDs");
    const parents = new Set(data[l.source].map((r) => r.id));
    if (ids.some((id) => !parents.has(id)))
      return error(422, l.key + " must reference " + l.source);
    if (
      l.kind === "1:1" &&
      rows.some((r) => r !== existing && r[l.key] === ids[0])
    )
      return error(409, l.key + " already linked");
  }
  if (existing) rows[index] = row;
  else {
    if (
      rows.length >= 5000 ||
      Object.values(data).reduce((n, t) => n + t.length, 0) >= 10000
    )
      return error(409, "Row limit reached");
    rows.push(row);
  }
  return { status: existing ? 200 : 201, result: row };
}
