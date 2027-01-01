// Creates the local Fastify app and connects project storage to SQLite.
import { DatabaseSync } from "node:sqlite";
import { routes } from "./routes.mjs";
export function createApp(file = ":memory:") {
  const db = new DatabaseSync(file);
  db.exec(
    "CREATE TABLE IF NOT EXISTS projects (id INTEGER PRIMARY KEY, name TEXT UNIQUE, schema TEXT, dataset TEXT)",
  );

  db.exec(
    "CREATE TABLE IF NOT EXISTS grants (id INTEGER PRIMARY KEY, ref TEXT UNIQUE, mode TEXT, hash TEXT, created TEXT)",
  );
  for (const col of ["updated", "removed"])
    if (
      !db
        .prepare("PRAGMA table_info(projects)")
        .all()
        .some((c) => c.name === col)
    )
      db.exec("ALTER TABLE projects ADD COLUMN " + col + " INTEGER DEFAULT 0");
  db.exec(
    "CREATE TRIGGER IF NOT EXISTS created AFTER INSERT ON projects BEGIN UPDATE projects SET updated=unixepoch()*1000 WHERE id=new.id; END; CREATE TRIGGER IF NOT EXISTS modified AFTER UPDATE OF name,schema,dataset,removed ON projects BEGIN UPDATE projects SET updated=unixepoch()*1000 WHERE id=new.id; END;",
  );
  const app = routes({
    all: () => db.prepare("SELECT * FROM projects ORDER BY id DESC").all(),
    trash(id, removed) {
      if (removed) db.prepare("DELETE FROM grants WHERE id=?").run(id);
      db.prepare("UPDATE projects SET removed=? WHERE id=?").run(
        Number(removed),
        id,
      );
    },
    access: (id) => db.prepare("SELECT * FROM grants WHERE id=?").get(id),
    lookup: (ref) => db.prepare("SELECT * FROM grants WHERE ref=?").get(ref),
    authorize(id, grant) {
      if (!grant) return db.prepare("DELETE FROM grants WHERE id=?").run(id);
      db.prepare("INSERT OR REPLACE INTO grants VALUES (?,?,?,?,?)").run(
        id,
        grant.ref,
        grant.mode,
        grant.hash,
        grant.created,
      );
    },
    get: (id) =>
      db.prepare("SELECT * FROM projects WHERE removed=0 AND id=?").get(id),
    list: () =>
      db
        .prepare(
          "SELECT id,name FROM projects WHERE removed=0 ORDER BY id DESC",
        )
        .all(),
    save(id, args) {
      if (id) {
        db.prepare(
          "UPDATE projects SET name=?,schema=?,dataset=? WHERE id=?",
        ).run(...args, id);
        return id;
      }
      return db
        .prepare("INSERT INTO projects(name,schema,dataset) VALUES(?,?,?)")
        .run(...args).lastInsertRowid;
    },
    update(id, data) {
      db.prepare("UPDATE projects SET dataset=? WHERE id=?").run(data, id);
    },
  });
  app.addHook("onClose", async () => db.close());
  return app;
}
