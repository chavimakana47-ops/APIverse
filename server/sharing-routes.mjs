// Manages sharing permissions and checks bearer keys before forwarding shared requests.
import {
  randomBytes,
  randomUUID,
  createHash,
  timingSafeEqual,
} from "node:crypto";

const digest = (key) => createHash("sha256").update(key).digest();
export const methods = ["GET", "POST", "PUT", "PATCH", "DELETE"];
export function sharingRoutes(app, store) {
  const manage = "/editor/projects/:id/sharing";
  app.get(manage, async (req, reply) => {
    reply.header("Cache-Control", "private, no-store");
    const project = store.get(req.params.id);
    if (!project) return reply.code(404).send({ message: "Missing project" });
    const grant = store.access(project.id);
    return grant
      ? { ref: grant.ref, mode: grant.mode, created: grant.created }
      : { mode: "off" };
  });
  app.post(manage, async (req, reply) => {
    reply.header("Cache-Control", "private, no-store");
    const project = store.get(req.params.id);
    if (!project) return reply.code(404).send({ message: "Missing project" });
    const { action, mode } = req.body ?? {};
    const existing = store.access(project.id);
    if (action === "revoke") {
      await store.authorize(project.id, null);
      return { mode: "off" };
    }
    if (action !== "issue" || !["read", "write"].includes(mode))
      return reply.code(422).send({ message: "Choose an access level." });
    const key = "apy_" + randomBytes(32).toString("base64url");
    const grant = {
      ref: existing?.ref ?? randomUUID(),
      mode,
      created: new Date().toISOString(),
    };
    await store.authorize(project.id, {
      ...grant,
      hash: digest(key).toString("hex"),
    });
    return { ...grant, key };
  });
  app.route({
    method: [...methods, "OPTIONS"],
    url: "/shared/:ref/*",
    handler: async (req, reply) => {
      reply
        .header("Cache-Control", "private, no-store")
        .header("Access-Control-Allow-Origin", "*");
      if (req.method === "OPTIONS")
        return reply
          .header("Access-Control-Allow-Methods", methods.join(", "))
          .header("Access-Control-Allow-Headers", "Authorization, Content-Type")
          .code(204)
          .send();
      const grant = store.lookup(req.params.ref);
      const token = /^Bearer (apy_[A-Za-z0-9_-]{43})$/i.exec(
        req.headers.authorization ?? "",
      )?.[1];
      if (
        !grant ||
        !token ||
        !timingSafeEqual(digest(token), Buffer.from(grant.hash, "hex"))
      )
        return reply.code(401).send({ message: "Missing or invalid API key." });
      if (grant.mode !== "write" && req.method !== "GET")
        return reply.code(403).send({ message: "This key is read-only." });
      const path = req.params["*"];
      if (!/^[a-z][a-z0-9_]*(?:\/[0-9]+(?:\/[a-z][a-z0-9_]*)?)?$/.test(path))
        return reply.code(404).send({ message: "Invalid mock route." });
      const result = await app.inject({
        method: req.method,
        url: "/api/" + grant.id + "/" + path,
        payload: ["POST", "PUT", "PATCH"].includes(req.method)
          ? req.body
          : undefined,
      });
      return reply
        .code(result.statusCode)
        .type("application/json")
        .send(result.body || undefined);
    },
  });
}
