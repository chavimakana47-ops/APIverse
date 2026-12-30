import { mutate } from "./writes.mjs";
import Fastify from "fastify";

import { generate } from "./model.mjs";

export function routes(store) {
  const app = Fastify();
  app.addHook("onRequest", async (req, reply) => {
    const origin = req.headers.origin;
    if (origin && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin))
      return reply.code(403).send({ message: "Local requests only" });
    if (origin && req.url.startsWith("/api/"))
      reply.header("Access-Control-Allow-Origin", origin);
    if (
      req.method === "POST" &&
      !req.url.startsWith("/api/") &&
      (req.headers["x-editor"] !== "local" ||
        (origin &&
          origin !== "http://" + req.headers.host &&
          ![
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:3030",
            "http://127.0.0.1:3030",
          ].includes(origin)))
    )
      return reply.code(403).send({ message: "Editor only" });
  });
  const get = store.get;
  app.get("/editor/projects", async () => store.list());
  app.get("/editor/projects/:id", async (req, reply) => {
    const p = get(req.params.id);
    return p
      ? { id: p.id, name: p.name, ...JSON.parse(p.schema) }
      : reply.code(404).send({ message: "Missing project" });
  });
  app.post("/editor/projects", async (req, reply) => {
    const { id, name, entities, links, seed } = req.body ?? {};
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 60 ||
      (id != null && (!Number.isSafeInteger(id) || !get(id)))
    )
      return reply.code(400).send({ message: "Check project name or ID." });
    let data;
    try {
      data = generate({ entities, links, seed });
    } catch (e) {
      return reply.code(422).send({ message: e.message });
    }
    const args = [
      name.trim(),
      JSON.stringify({ entities, links, seed }),
      JSON.stringify(data),
    ];
    try {
      return { id: store.save(id, args) };
    } catch (e) {
      if (e.message.includes("UNIQUE"))
        return reply.code(409).send({ message: "Project name already used." });
      throw e;
    }
  });
  for (const path of [
    "/api/:project/:table",
    "/api/:project/:table/:id",
    "/api/:project/:table/:id/:child",
  ]) {
    app.get(path, async (req, reply) => {
      const { project, table, id, child } = req.params;
      const p = get(project);
      if (p) {
        const data = JSON.parse(p.dataset);
        if (Object.hasOwn(data, table)) {
          if (!id) return data[table];
          const row = data[table].find((r) => String(r.id) === id);
          if (row && !child) return row;
          const link = JSON.parse(p.schema).links.find(
            (l) => l.source === table && l.target === child,
          );
          if (row && link)
            return data[child].filter((r) => r[link.key] === row.id);
        }
      }
      return reply.code(404).send({ message: "Resource not found" });
    });
  }
  app.options("/api/*", async (req, reply) =>
    reply
      .header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE")
      .header("Access-Control-Allow-Headers", "Content-Type")
      .code(204)
      .send(),
  );
  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
    app.route({
      method,
      url: "/api/:project/:table" + (method === "POST" ? "" : "/:id"),
      handler: async (req, reply) => {
        const p = get(req.params.project);
        if (!p) return reply.code(404).send({ message: "Missing project" });
        const data = JSON.parse(p.dataset);
        const { status, result } = mutate(req, JSON.parse(p.schema), data);
        if (status < 300) store.update(p.id, JSON.stringify(data));
        return reply.code(status).send(result);
      },
    });
  }
  return app;
}
