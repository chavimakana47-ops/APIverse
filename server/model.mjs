// Checks the schema and seed, then generates synthetic records linked across tables.
import { generator } from "./rules.mjs";
import { Faker, en } from "@faker-js/faker";

export function generate({ entities, links, seed }) {
  const fail = (msg) => {
    throw new Error(msg);
  };
  if (
    !Array.isArray(entities) ||
    !entities.length ||
    entities.length > 24 ||
    !Array.isArray(links) ||
    links.length > 48 ||
    !Number.isSafeInteger(seed)
  )
    fail("Use 1–24 tables and an integer seed.");
  const fake = new Faker({ locale: [en] });
  fake.seed(seed);
  const types = {
    Name: () => fake.person.fullName(),
    Email: () => fake.internet.email({ provider: "example.com" }),
    Integer: () => fake.number.int(999),
    Decimal: () => fake.number.float({ min: 1, max: 500, fractionDigits: 2 }),
    Boolean: () => fake.datatype.boolean(),
    Text: () => fake.commerce.productName(),
    Date: () =>
      fake.date
        .between({ from: "2025-01-01", to: "2026-01-01" })
        .toISOString()
        .slice(0, 10),
    Status: () =>
      fake.helpers.arrayElement(["Pending", "Shipped", "Delivered"]),
  };
  const rows = Object.create(null);
  let total = 0;
  const valid = (s) =>
    typeof s === "string" && /^[a-zA-Z][a-zA-Z0-9_]{0,31}$/.test(s);
  for (const { name, count, fields } of entities) {
    if (!valid(name) || name !== name.toLowerCase() || rows[name])
      fail("Use unique lowercase table names beginning with a letter.");
    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > 5000 ||
      (total += count) > 10000
    )
      fail("Use 1–5,000 rows per table and at most 10,000 total.");
    if (!Array.isArray(fields) || fields.length > 20)
      fail("Use up to 20 fields.");
    const used = new Set(["id"]);
    for (const f of fields) {
      if (!valid(f.name) || used.has(f.name) || !Object.hasOwn(types, f.type))
        fail(
          "Check field names and types in " +
            name +
            ". Use unique names and reserve id.",
        );
      used.add(f.name);
    }
    const builders = fields.map((f) =>
      generator(f, count, fake, types[f.type]),
    );
    rows[name] = Array.from({ length: count }, (_, i) => {
      const row = { id: i + 1 };
      fields.forEach((f, j) => (row[f.name] = builders[j](i)));
      return row;
    });
  }
  for (const { source, target, key, kind = "1:N" } of links) {
    const p = rows[source],
      c = rows[target];
    if (
      !p ||
      !c ||
      source === target ||
      !valid(key) ||
      Object.hasOwn(c[0], key)
    )
      fail("Choose distinct tables and a unique foreign key.");
    if (!["1:N", "1:1", "M:N"].includes(kind))
      fail("Unknown relationship type.");
    if (kind === "1:1" && c.length > p.length)
      fail(
        target +
          " needs at least " +
          c.length +
          " distinct " +
          source +
          " rows.",
      );
    c.forEach((r, i) => {
      const first = (i % p.length) + 1;
      r[key] =
        kind === "M:N"
          ? Array.from(
              { length: Math.min(2, p.length) },
              (_, j) => ((i + j) % p.length) + 1,
            )
          : first;
    });
  }
  return rows;
}
