// Edits field constraints such as required values, ranges and allowed choices.
export type Field = {
  name: string;
  type: string;
  required?: boolean;
  nullable?: boolean;
  unique?: boolean;
  min?: number;
  max?: number;
  default?: string | number | boolean;
  choices?: string[];
};
export function FieldRules({
  field: f,
  update,
}: {
  field: Field;
  update: (field: Field) => void;
}) {
  const numeric = ["Integer", "Decimal"].includes(f.type);
  return (
    <details className="rules">
      <summary>
        Rules ·{" "}
        {[
          f.required === false ? "Optional" : "Required",
          f.unique && "Unique",
          f.nullable && "Nullable",
          f.min !== undefined && "Min " + f.min,
          f.max !== undefined && "Max " + f.max,
          f.default !== undefined && "Default set",
          f.choices?.length && "Custom list",
        ]
          .filter(Boolean)
          .join(" · ")}
      </summary>
      <div className="checks">
        {(["required", "unique", "nullable"] as const).map((k) => (
          <label key={k}>
            <input
              type="checkbox"
              checked={f[k] ?? k === "required"}
              onChange={(e) => update({ ...f, [k]: e.target.checked })}
            />
            {k}
          </label>
        ))}
      </div>
      {numeric && (
        <section>
          {(["min", "max"] as const).map((k) => (
            <label key={k}>
              {k}
              <input
                type="number"
                step={f.type === "Integer" ? 1 : "any"}
                value={f[k] ?? ""}
                onChange={(e) =>
                  update({
                    ...f,
                    [k]: e.target.value === "" ? undefined : +e.target.value,
                  })
                }
              />
            </label>
          ))}
        </section>
      )}
      {f.type === "Text" && (
        <label>
          Generated values · comma separated
          <input
            placeholder="Basic, Premium, Enterprise"
            defaultValue={f.choices?.join(", ")}
            onChange={(e) =>
              update({
                ...f,
                choices: e.target.value
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            }
          />
        </label>
      )}
      <label>
        Default when omitted on write
        {f.type === "Boolean" || f.type === "Status" ? (
          <select
            value={String(f.default ?? "")}
            onChange={(e) =>
              update({
                ...f,
                default: !e.target.value
                  ? undefined
                  : f.type === "Boolean"
                    ? e.target.value === "true"
                    : e.target.value,
              })
            }
          >
            <option value="">No default</option>
            {(f.type === "Boolean"
              ? ["true", "false"]
              : ["Pending", "Shipped", "Delivered"]
            ).map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        ) : (
          <input
            type={
              numeric
                ? "number"
                : f.type === "Date"
                  ? "date"
                  : f.type === "Email"
                    ? "email"
                    : "text"
            }
            step="any"
            value={String(f.default ?? "")}
            onChange={(e) =>
              update({
                ...f,
                default:
                  e.target.value === ""
                    ? undefined
                    : numeric
                      ? +e.target.value
                      : e.target.value,
              })
            }
          />
        )}
      </label>
    </details>
  );
}
