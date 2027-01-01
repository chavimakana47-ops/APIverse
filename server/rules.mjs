// Defines field validation, generated values and relationship reference checks.
export function validField(f, v) {
  if (v === null) return !!f.nullable;
  if (f.choices?.length && !f.choices.includes(v)) return false;
  switch (f.type) {
    case "Integer":
    case "Decimal":
      return (
        (f.type === "Integer" ? Number.isSafeInteger(v) : Number.isFinite(v)) &&
        v >= (f.min ?? -Infinity) &&
        v <= (f.max ?? Infinity)
      );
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
export function generator(f, count, fake, standard) {
  const fail = (msg) => {
    throw Error(f.name + ": " + msg);
  };
  const numeric = ["Integer", "Decimal"].includes(f.type);
  if (
    f.choices !== undefined &&
    (!Array.isArray(f.choices) ||
      f.type !== "Text" ||
      f.choices.length > 100 ||
      f.choices.some((v) => typeof v !== "string" || !v.trim()))
  )
    fail("Use up to 100 text options.");
  if (
    [f.min, f.max].some(
      (v) =>
        v !== undefined &&
        (!numeric ||
          !Number.isFinite(v) ||
          Math.abs(v) > 1e9 ||
          (f.type === "Integer" && !Number.isInteger(v))),
    )
  )
    fail("Check numeric limits (±1 billion).");
  if (f.default !== undefined && !validField(f, f.default))
    fail("Default does not match the field rules.");
  let next = () => standard();
  if (f.choices?.length) next = () => fake.helpers.arrayElement(f.choices);
  if (f.unique) {
    const pool = f.choices?.length
      ? f.choices
      : f.type === "Status"
        ? ["Pending", "Shipped", "Delivered"]
        : f.type === "Boolean"
          ? [true, false]
          : null;
    if (pool) {
      const values = fake.helpers.shuffle([...new Set(pool)]);
      if (count > values.length)
        fail("Too few distinct values for unique rows.");
      next = (i) => values[i];
    } else if (f.type === "Email")
      next = (i) => "user" + (i + 1) + "@example.com";
    else if (f.type === "Date")
      next = (i) =>
        new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10);
    else if (!numeric) next = (i) => standard() + " " + (i + 1);
  }
  if (numeric && (f.min !== undefined || f.max !== undefined || f.unique)) {
    const scale = f.type === "Integer" ? 1 : 100;
    const lo = Math.ceil(
      (f.min ?? Math.min(0, (f.max ?? 999) - count)) * scale - 1e-6,
    );
    const hi = Math.floor(
      (f.max ?? Math.max(999, (f.min ?? 0) + count)) * scale + 1e-6,
    );
    if (hi < lo || (f.unique && hi - lo + 1 < count))
      fail("Widen the range for the requested rows (two decimal places).");
    const offset = fake.number.int({ min: lo, max: hi });
    next = (i) =>
      (f.unique
        ? lo + ((offset - lo + i) % (hi - lo + 1))
        : fake.number.int({ min: lo, max: hi })) / scale;
  }
  return (i) => {
    const v = next(i);
    if (!validField(f, v)) fail("Cannot generate this value. Check the rules.");
    return v;
  };
}
export const references = (link, row, id) =>
  link.kind === "M:N" ? row[link.key].includes(id) : row[link.key] === id;
