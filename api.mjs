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
  const app = routes({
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
    get: (id) => db.prepare("SELECT * FROM projects WHERE id=?").get(id),
    list: () =>
      db.prepare("SELECT id,name FROM projects ORDER BY id DESC").all(),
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
