import { DatabaseSync } from "node:sqlite";
import { routes } from "./routes.mjs";
export function createApp(file = ":memory:") {
  const db = new DatabaseSync(file);
  db.exec(
    "CREATE TABLE IF NOT EXISTS projects (id INTEGER PRIMARY KEY, name TEXT UNIQUE, schema TEXT, dataset TEXT)",
  );

  const app = routes({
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
