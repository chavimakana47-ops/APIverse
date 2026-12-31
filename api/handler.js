import { get, put, head } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { routes } from "../routes.mjs";

export async function serve(req, res, storage = { get, put, head }) {
  res.setHeader("Cache-Control", "private, no-store");
  const fail = (code, message) => res.status(code).json({ message });
  const { origin, host, cookie = "" } = req.headers;
  if (origin && origin !== "https://" + host)
    return fail(403, "Use your own browser workspace");
  const endpoint = req.query.endpoint;
  if (
    typeof endpoint !== "string" ||
    !/^(editor|api)\/[a-zA-Z0-9_/]+$/.test(endpoint)
  )
    return fail(404, "Unknown endpoint");
  const session = cookie.match(
    /(?:^|;\s*)__Host-apify=([a-f0-9-]{36})(?:;|$)/,
  )?.[1];
  const key = "workspaces/" + (session || randomUUID()) + ".json";
  // Compare writes against the original object, independent of transfer encoding.
  const version =
    session && req.method !== "GET" ? (await storage.head(key)).etag : null;
  const saved = session
    ? await storage.get(key, {
        access: "private",
        useCache: false,
        headers: { "Accept-Encoding": "identity" },
      })
    : null;
  const projects = saved ? await new Response(saved.stream).json() : [];
  let changed = false;
  const app = routes({
    get: (id) => projects.find((p) => String(p.id) === String(id)),
    list: () => projects.map(({ id, name }) => ({ id, name })),
    save(id, [name, schema, dataset]) {
      if (projects.some((p) => p.name === name && p.id !== id))
        throw Error("UNIQUE");
      const project = { id: id || projects.length + 1, name, schema, dataset };
      if (id)
        Object.assign(
          projects.find((p) => p.id === id),
          project,
        );
      else projects.unshift(project);
      changed = true;
      return project.id;
    },
    update(id, dataset) {
      projects.find((p) => p.id === id).dataset = dataset;
      changed = true;
    },
  });
  try {
    const result = await app.inject({
      url: "/" + endpoint,
      method: req.method,
      headers: {
        "x-apify-fault": req.headers["x-apify-fault"] || "",
        "x-editor": req.headers["x-editor"] || "",
        ...(["POST", "PUT", "PATCH"].includes(req.method)
          ? {
              "content-type": req.headers["content-type"] || "application/json",
            }
          : {}),
      },
      payload: ["GET", "DELETE", "HEAD"].includes(req.method)
        ? undefined
        : req.body,
    });
    if (changed && result.statusCode < 300) {
      const content = JSON.stringify(projects);
      if (Buffer.byteLength(content) > 4_000_000)
        return fail(413, "Workspace exceeds 4 MB. Reduce the number of rows.");
      try {
        await storage.put(key, content, {
          access: "private",
          addRandomSuffix: false,
          ...(saved ? { allowOverwrite: true, ifMatch: version } : {}),
        });
      } catch (e) {
        if (/Precondition|ETag mismatch/i.test(e.name + " " + e.message))
          return fail(409, "Workspace changed. Reload and retry.");
        throw e;
      }
      if (!session)
        res.setHeader(
          "Set-Cookie",
          "__Host-apify=" +
            key.slice(11, -5) +
            "; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=31536000",
        );
    }
    res.status(result.statusCode);
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.end(result.body);
  } finally {
    await app.close();
  }
}
export default async function handler(req, res) {
  try {
    await serve(req, res);
  } catch (e) {
    console.error("Workspace error", e.name, e.message);
    res
      .status(503)
      .json({ message: "Workspace storage unavailable. Retry shortly." });
  }
}
