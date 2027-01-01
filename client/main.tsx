// Starts the editor and connects the schema diagram, project state and data previews.
import { Dashboard, hosted, send } from "./Dashboard";
import { Studio } from "./Studio";
import { FieldRules, type Field } from "./FieldRules";
import { Chaos } from "./Chaos";
import { Runner } from "./Runner";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { create } from "zustand";
import {
  ReactFlow,
  Background,
  Controls,
  Handle,
  Position,
} from "@xyflow/react";
import {
  ChartColumn,
  Zap,
  Boxes,
  Workflow,
  Database,
  Braces,
  Plus,
  Play,
  Pencil,
  Trash2,
  KeyRound,
  Link2,
  Table2,
  Folder,
  LayoutGrid,
  X,
} from "lucide-react";
import "@xyflow/react/dist/style.css";
import "./style.css";

type Entity = {
  name: string;
  count: number;
  fields: Field[];
  position: { x: number; y: number };
};
type Relation = {
  kind?: "1:1" | "1:N" | "M:N";
  source: string;
  target: string;
  key: string;
};
export type Project = {
  name: string;
  id?: number;
  seed: number;
  entities: Entity[];
  links: Relation[];
};
const demo: Project = {
  name: "Storefront",
  seed: 42,
  entities: [
    {
      name: "users",
      count: 100,
      position: { x: 0, y: 0 },
      fields: [
        { name: "name", type: "Name" },
        { name: "email", type: "Email" },
        { name: "active", type: "Boolean" },
      ],
    },
    {
      name: "orders",
      count: 500,
      position: { x: 420, y: 65 },
      fields: [
        { name: "amount", type: "Decimal" },
        { name: "status", type: "Status" },
        { name: "createdAt", type: "Date" },
      ],
    },
  ],
  links: [{ source: "users", target: "orders", key: "userId" }],
};
const useWorkspace = create<{ project: Project; dirty: boolean }>(() => ({
  project: demo,
  dirty: true,
}));
const tabs = [
  "Schema builder",
  "Data explorer",
  "Endpoints",
  "Projects",
  "Chaos Mode",
  "Test studio",
];
const icons = [Workflow, Database, Braces, LayoutGrid, Zap, ChartColumn];
async function request(path: string, body?: Project) {
  const res = await fetch(
    path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Editor": "local" },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (!res.headers.get("content-type")?.includes("application/json"))
    throw Error(
      "API unavailable at " +
        path +
        " (HTTP " +
        res.status +
        "). Please retry shortly.",
    );
  const result = await res.json();
  if (!res.ok) throw Error(result.message);
  return result;
}
function Card({ data: d }: any) {
  return (
    <article className={d.i % 2 ? "alternate" : ""}>
      <Handle type="target" position={Position.Left} />
      <header>
        <Table2 />
        <strong>{d.name}</strong>
        <small>{d.count} rows</small>
        <button
          className="nodrag"
          aria-label={"Edit " + d.name}
          onClick={d.edit}
        >
          <Pencil />
        </button>
      </header>
      <section>
        <KeyRound color="var(--clay)" />
        id <small>Integer</small>
      </section>
      {d.keys.map(({ key: k, kind }: Relation) => (
        <section key={k}>
          <Link2 color="var(--riviera)" />
          {k}
          <small>{kind === "M:N" ? "Integer[]" : "Integer"}</small>
        </section>
      ))}
      {d.fields.map((f: any) => (
        <section key={f.name}>
          <span className="dot" />
          {f.name}
          <small>
            {f.unique ? "Unique · " : ""}
            {f.type}
          </small>
        </section>
      ))}
      <Handle type="source" position={Position.Right} />
    </article>
  );
}
const nodeTypes = { entity: Card };
function App() {
  const { project: p, dirty } = useWorkspace();
  const { entities, links } = p;
  const [tab, go] = useState(location.search.includes("projects=1") ? 3 : 0),
    [modal, show] = useState(""),
    [err, error] = useState(""),
    [busy, loading] = useState(false);
  const [draft, set] = useState<Entity>(demo.entities[0]),
    [idx, index] = useState(-1),
    [name, rename] = useState("");
  const [rel, link] = useState<Relation>(demo.links[0]);
  const [user, setUser] = useState<{ name?: string; providers: string[] }>({
      providers: [],
    }),
    [table, select] = useState(""),
    [rows, fill] = useState<any[]>([]);
  const [query, search] = useState("");
  const [history, remember] = useState<{ project: Project; dirty: boolean }[]>(
    [],
  );
  const [revision, refresh] = useState(0);
  const filtered = rows.filter(
    (r) =>
      !query ||
      Object.values(r).some((v) =>
        String(v).toLowerCase().includes(query.toLowerCase()),
      ),
  );
  const base = "/api/" + p.id + "/";
  function edit(data: Partial<Project>) {
    remember([...history.slice(-19), { project: p, dirty }]);
    useWorkspace.setState({ project: { ...p, ...data }, dirty: true });
    error("");
    show("");
    go(0);
  }
  function open(t: string) {
    error("");
    show(t);
  }
  function entity(i: number) {
    index(i);
    set(
      entities[i] ?? {
        name: "",
        count: 100,
        fields: [],
        position: {
          x: i < 0 ? (entities.length % 2) * 420 : 0,
          y: Math.floor(entities.length / 2) * 350,
        },
      },
    );
    open("Table");
  }
  function relation(source = entities[0]?.name, target = entities[1]?.name) {
    link({ source, target, key: source?.replace(/s$/, "") + "Id" });
    open("Relationship");
  }
  async function run(fn: () => Promise<void>) {
    loading(true);
    error("");
    try {
      await fn();
    } catch (e) {
      error(String(e));
    } finally {
      loading(false);
    }
  }
  async function navigate(i: number) {
    error("");
    go(i);
  }
  useEffect(() => {
    const channel =
      hosted && typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("apify-session")
        : null;
    if (channel) {
      channel.onmessage = () => location.replace("/");
      if (location.search.includes("authChanged")) {
        channel.postMessage("reload");
        window.history.replaceState(null, "", "/?projects=1");
      }
    }
    run(async () => {
      const [all, account] = await Promise.all([
        request("/editor/projects"),
        hosted ? send("/editor/auth/status") : null,
      ]);
      if (account) setUser(account);
      if (all.length)
        useWorkspace.setState({
          project: await request("/editor/projects/" + all[0].id),
          dirty: false,
        });
    });
    return () => channel?.close();
  }, []);
  useEffect(() => {
    if (tab !== 1 || dirty || !table) return;
    let active = true;
    fill([]);
    request("/editor/projects/" + p.id + "/rows/" + table)
      .then((v) => {
        if (active) fill(v);
      })
      .catch((e) => {
        if (active) error(String(e));
      });
    return () => {
      active = false;
    };
  }, [tab, table, p.id, dirty, revision]);
  useEffect(() => {
    search("");
  }, [table, tab]);
  function save() {
    const valid = (s: string) => /^[a-zA-Z][a-zA-Z0-9_]{0,31}$/.test(s);
    if (modal === "New project") {
      if (!name.trim()) return error("Enter a project name.");
      remember([]);
      useWorkspace.setState({
        project: { name: name.trim(), entities: [], links: [], seed: 42 },
        dirty: true,
      });
      show("");
      go(0);
      return;
    }
    if (modal === "Relationship") {
      if (
        !rel.source ||
        !rel.target ||
        rel.source === rel.target ||
        links.some((l) => l.source === rel.source && l.target === rel.target) ||
        !valid(rel.key) ||
        rel.key === "id" ||
        entities
          .find((t) => t.name === rel.target)
          ?.fields.some((f) => f.name === rel.key) ||
        links.some((l) => l.target === rel.target && l.key === rel.key)
      )
        return error(
          "Choose two different tables, a new relationship and an unused key.",
        );
      edit({ links: [...links, rel] });
      return;
    }
    const old = entities[idx]?.name;
    if (draft.fields.length > 20 || (idx < 0 && entities.length >= 24))
      return error("Use up to 24 tables with 20 fields each.");
    if (
      !valid(draft.name) ||
      entities.some((t, i) => t.name === draft.name && i !== idx) ||
      !Number.isInteger(draft.count) ||
      draft.count < 1 ||
      draft.count > 5000
    )
      return error(
        "Use a unique table name starting with a letter and 1–5000 rows.",
      );
    const keys = [
      "id",
      ...links.filter((l) => l.target === old).map((l) => l.key),
      ...draft.fields.map((f) => f.name),
    ];
    if (keys.some((k) => !valid(k)) || new Set(keys).size !== keys.length)
      return error(
        "Use unique field names starting with a letter. ID and relationship keys are reserved.",
      );
    edit({
      entities:
        idx < 0
          ? [...entities, draft]
          : entities.map((t, i) => (i === idx ? draft : t)),
      links: links.map((l) => ({
        ...l,
        source: l.source === old ? draft.name : l.source,
        target: l.target === old ? draft.name : l.target,
      })),
    });
  }
  const nodes = entities.map((t, i) => ({
    id: t.name,
    position: t.position,
    type: "entity",
    data: {
      ...t,
      i,
      edit: () => entity(i),
      keys: links.filter((l) => l.target === t.name),
    },
  }));
  const columns = [
    "id",
    ...links.filter((l) => l.target === table).map((l) => l.key),
    ...(entities.find((t) => t.name === table)?.fields.map((f) => f.name) ??
      []),
  ];
  function discard() {
    return (
      p === demo ||
      !dirty ||
      !p.entities.length ||
      confirm("Leave this draft? Any changes since generation will be lost.")
    );
  }
  return (
    <main>
      <aside>
        <h1>
          <Boxes />
          APIverse
        </h1>
        <label>Workspace</label>
        {tabs.map((t, i) => {
          const Icon = icons[i];
          return (
            <button
              key={t}
              className={tab === i ? "active" : ""}
              onClick={() => {
                if (i === 1) select(entities[0]?.name);
                navigate(i);
              }}
            >
              <Icon />
              {t}
            </button>
          );
        })}
        <label>Tables · {entities.length}</label>
        {entities.map((t, i) => (
          <button key={t.name} onClick={() => entity(i)}>
            <Table2 />
            {t.name}
            <small>{t.count}</small>
          </button>
        ))}
        <footer>
          <span className="dot" />
          {["localhost", "127.0.0.1"].includes(location.hostname)
            ? "Local workspace"
            : user.name || "Browser workspace"}
        </footer>
      </aside>
      <div className="workspace">
        <header className="top">
          <Folder />
          {p.name}
          <span>/</span>
          {tabs[tab]}
          {hosted && (
            <button className="push" onClick={() => navigate(3)}>
              {user.name || "Sign in"}
            </button>
          )}
          <button
            className={hosted ? "" : "push"}
            onClick={() => {
              if (discard()) {
                rename("");
                open("New project");
              }
            }}
          >
            <Plus />
            New project
          </button>
        </header>
        <div className="toolbar">
          <div>
            <h2>{tabs[tab]}</h2>
            {tab === 3 ? (
              <p>Manage projects, records and shared APIs.</p>
            ) : (
              <p>
                {entities.length} tables · {links.length} relationships ·{" "}
                {entities.reduce((s, t) => s + t.count, 0).toLocaleString()}{" "}
                seed rows {dirty ? "· Draft" : "· Generated"}
              </p>
            )}
          </div>
          {tab === 0 && (
            <>
              {history.length > 0 && (
                <button
                  onClick={() => {
                    useWorkspace.setState(history[history.length - 1]);
                    remember(history.slice(0, -1));
                    error("");
                  }}
                >
                  Undo
                </button>
              )}
              <button disabled={entities.length < 2} onClick={() => relation()}>
                <Link2 />
                Relationship
              </button>
              <button onClick={() => entity(-1)}>
                <Plus />
                Add table
              </button>
            </>
          )}
          {tab !== 3 && (
            <button
              className="primary"
              disabled={busy || !entities.length}
              onClick={() =>
                run(async () => {
                  if (
                    p.id &&
                    !confirm(
                      "Regenerate this dataset? This replaces all changes made through the API.",
                    )
                  )
                    return;
                  const { id } = await request("/editor/projects", p);
                  useWorkspace.setState({
                    project: { ...p, id },
                    dirty: false,
                  });
                  remember([]);
                  refresh((v) => v + 1);
                  select(entities[0].name);
                  go(1);
                })
              }
            >
              <Play />
              {busy ? "Working…" : p.id ? "Regenerate data" : "Generate data"}
            </button>
          )}
        </div>
        {err && !modal && <p role="alert">{err}</p>}
        {tab === 0 ? (
          <div className="canvas">
            <ReactFlow
              key={JSON.stringify(
                entities.map((t) => [t.name, t.fields.length]),
              )}
              nodes={nodes}
              nodeTypes={nodeTypes}
              edges={links.map((l, i) => ({
                ...l,
                id: String(i),
                label: l.kind ?? "1:N",
                labelStyle: { fontWeight: 700, fill: "var(--riviera)" },
                style: { stroke: "var(--clay)", strokeWidth: 2 },
              }))}
              onConnect={(c) => relation(c.source, c.target)}
              onEdgeClick={(_, e) => {
                if (confirm("Remove this relationship?"))
                  edit({ links: links.filter((_, i) => String(i) !== e.id) });
              }}
              onNodesChange={(changes) => {
                for (const c of changes)
                  if (c.type === "position" && c.position)
                    useWorkspace.setState({
                      project: {
                        ...p,
                        entities: entities.map((t) =>
                          t.name === c.id ? { ...t, position: c.position! } : t,
                        ),
                      },
                    });
              }}
              fitView
              fitViewOptions={{ padding: 0.24, maxZoom: 1.12 }}
              deleteKeyCode={null}
            >
              <Background gap={19} color="#cbb99f" size={1.3} />
              <Controls showInteractive={false} />
            </ReactFlow>
            {!entities.length && (
              <button className="empty" onClick={() => entity(-1)}>
                <Plus />
                Create your first table
              </button>
            )}
            <div className="seed">
              Seed{" "}
              <input
                aria-label="Seed"
                type="number"
                value={p.seed}
                onChange={(e) => edit({ seed: +e.target.value })}
              />
            </div>
            <p className="hint">
              Drag between ports to connect tables. Click a line to remove it.
            </p>
          </div>
        ) : (
          <div className="content">
            {tab === 3 ? (
              <Dashboard
                current={p.id}
                user={user}
                discard={discard}
                open={(id) => {
                  if (discard())
                    run(async () => {
                      const project = await request("/editor/projects/" + id);
                      remember([]);
                      useWorkspace.setState({ project, dirty: false });
                      go(0);
                    });
                }}
              />
            ) : dirty ? (
              "Generate data to save this draft."
            ) : tab === 5 ? (
              <Studio project={p} />
            ) : tab === 4 ? (
              <Chaos project={p} base={base} />
            ) : tab === 2 ? (
              <Runner project={p} base={base} />
            ) : (
              <>
                <select
                  aria-label="Table"
                  value={table}
                  onChange={(e) => select(e.target.value)}
                >
                  {entities.map((t) => (
                    <option key={t.name}>{t.name}</option>
                  ))}
                </select>{" "}
                <input
                  type="search"
                  placeholder="Search all fields"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />{" "}
                <span>
                  {filtered.length} of {rows.length} records
                </span>
                {filtered.length === 0 && query && <p>No matching records.</p>}
                <table>
                  <thead>
                    <tr>
                      {columns.map((k) => (
                        <th key={k}>{k}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((r) => (
                      <tr key={r.id}>
                        {columns.map((k) => (
                          <td key={k}>
                            {Object.hasOwn(r, k)
                              ? JSON.stringify(r[k])?.replace(/^"|"$/g, "")
                              : "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </div>
        )}
      </div>
      {modal && (
        <div className="overlay">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <header>
              <h2>{modal}</h2>
              <button type="button" onClick={() => show("")} aria-label="Close">
                <X />
              </button>
            </header>
            {modal === "New project" ? (
              <input
                autoFocus
                placeholder="Project name"
                maxLength={60}
                value={name}
                onChange={(e) => rename(e.target.value)}
              />
            ) : modal === "Table" ? (
              <>
                <label>Table name</label>
                <input
                  autoFocus
                  placeholder="products"
                  value={draft.name}
                  onChange={(e) =>
                    set({ ...draft, name: e.target.value.toLowerCase() })
                  }
                />
                <label>Rows</label>
                <input
                  type="number"
                  value={draft.count}
                  onChange={(e) => set({ ...draft, count: +e.target.value })}
                />
                <label>Fields · id is automatic</label>
                {draft.fields.map((f, i) => (
                  <div className="field" key={i}>
                    <section>
                      <input
                        placeholder="Field name"
                        value={f.name}
                        onChange={(e) =>
                          set({
                            ...draft,
                            fields: draft.fields.map((v, j) =>
                              j === i ? { ...v, name: e.target.value } : v,
                            ),
                          })
                        }
                      />
                      <select
                        value={f.type}
                        onChange={(e) =>
                          set({
                            ...draft,
                            fields: draft.fields.map((v, j) =>
                              j === i
                                ? { name: v.name, type: e.target.value }
                                : v,
                            ),
                          })
                        }
                      >
                        {[
                          "Name",
                          "Email",
                          "Integer",
                          "Decimal",
                          "Boolean",
                          "Text",
                          "Status",
                          "Date",
                        ].map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        aria-label="Remove field"
                        onClick={() =>
                          set({
                            ...draft,
                            fields: draft.fields.filter((_, j) => j !== i),
                          })
                        }
                      >
                        <Trash2 />
                      </button>
                    </section>
                    <FieldRules
                      key={f.type}
                      field={f}
                      update={(field) =>
                        set({
                          ...draft,
                          fields: draft.fields.map((v, j) =>
                            i === j ? field : v,
                          ),
                        })
                      }
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    set({
                      ...draft,
                      fields: [...draft.fields, { name: "", type: "Text" }],
                    })
                  }
                >
                  <Plus />
                  Add field
                </button>
              </>
            ) : (
              <>
                <label>
                  Relationship type
                  <select
                    value={rel.kind ?? "1:N"}
                    onChange={(e) =>
                      link({
                        ...rel,
                        kind: e.target.value as Relation["kind"],
                        key:
                          rel.source.replace(/s$/, "") +
                          (e.target.value === "M:N" ? "Ids" : "Id"),
                      })
                    }
                  >
                    <option value="1:N">One to many</option>
                    <option value="1:1">One to one</option>
                    <option value="M:N">Many to many</option>
                  </select>
                </label>
                {(["source", "target"] as const).map((k) => (
                  <div key={k}>
                    <label>
                      {k === "source" ? "Source table" : "Target table"}
                    </label>
                    <select
                      value={rel[k]}
                      onChange={(e) =>
                        link({
                          ...rel,
                          [k]: e.target.value,
                          ...(k === "source"
                            ? {
                                key:
                                  e.target.value.replace(/s$/, "") +
                                  (rel.kind === "M:N" ? "Ids" : "Id"),
                              }
                            : {}),
                        })
                      }
                    >
                      {entities.map((t) => (
                        <option key={t.name}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                ))}
                <label>
                  {rel.kind === "M:N" ? "ID array" : "Foreign key"} on{" "}
                  {rel.target}
                </label>
                <input
                  value={rel.key}
                  onChange={(e) => link({ ...rel, key: e.target.value })}
                />
              </>
            )}
            {err && <p role="alert">{err}</p>}
            <section>
              {modal === "Table" && idx >= 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const n = entities[idx].name;
                    if (confirm("Remove " + n + " and its relationships?"))
                      edit({
                        entities: entities.filter((t) => t.name !== n),
                        links: links.filter(
                          (l) => l.source !== n && l.target !== n,
                        ),
                      });
                  }}
                >
                  Remove table
                </button>
              )}
              <button className="primary push">
                {modal === "New project" ? "Create project" : "Save"}
              </button>
            </section>
          </form>
        </div>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
