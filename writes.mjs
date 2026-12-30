function valid(type, v) {
  switch (type) {
    case "Integer":
      return Number.isSafeInteger(v);
    case "Decimal":
      return Number.isFinite(v);
    case "Boolean":
      return typeof v === "boolean";
    case "Email":
      return typeof v === "string" && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
    case "Date":
      return (
        typeof v === "string" &&
        /^\d{4}-\d\d-\d\d$/.test(v) &&
        Number.isFinite(Date.parse(v)) &&
        new Date(v).toISOString().startsWith(v)
      );
    case "Status":
      return ["Pending", "Shipped", "Delivered"].includes(v);
    default:
      return typeof v === "string" && !!v.trim();
  }
}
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
        data[l.target].some((r) => r[l.key] === existing.id)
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
  for (const f of fields)
    if (!Object.hasOwn(row, f.name) || !valid(f.type, row[f.name]))
      return error(422, f.name + " requires " + f.type);
  for (const l of links)
    if (!data[l.source].some((r) => r.id === row[l.key]))
      return error(
        422,
        l.key + " must reference an existing " + l.source + " record",
      );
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
