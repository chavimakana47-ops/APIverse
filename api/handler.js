// Adapts hosted requests to the shared routes and stores private workspaces in Vercel Blob.
import { identity, accountRoute } from "../server/accounts.mjs";
import { get, put, head } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { routes } from "../server/routes.mjs";

export async function serve(req, res, storage = { get, put, head }) {
  res.setHeader("Cache-Control", "private, no-store");
  const fail = (code, message) => res.status(code).json({ message });
  const { origin, host, cookie = "" } = req.headers;

  const endpoint = req.query.endpoint;
  if (
    typeof endpoint !== "string" ||
    !/^(editor|api|shared)\/[a-zA-Z0-9_/-]+$/.test(endpoint)
  )
    return fail(404, "Unknown endpoint");
  const external = endpoint.startsWith("shared/");
  if (!external && origin && origin !== "https://" + host)
    return fail(403, "Use your own browser workspace");
  let session = cookie.match(
    /(?:^|;\s*)__Host-apify=([a-f0-9-]{36})(?:;|$)/,
  )?.[1];
  if (endpoint.startsWith("editor/auth/"))
    return accountRoute(
      req,
      res,
      storage,
      endpoint.slice("editor/auth/".length),
    );
  const guestSession = session;
  const account = external ? null : await identity(req, storage);
  if (account) session = account.space;
  const guestRows = async () => {
    if (!account || !guestSession) return [];
    const guestFile = await storage.get(
      "workspaces/" + guestSession + ".json",
      { access: "private", useCache: false },
    );
    return guestFile
      ? (await new Response(guestFile.stream).json()).filter((p) => !p.removed)
      : [];
  };
  if (external) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    if (req.method === "OPTIONS") {
      res.setHeader(
        "Access-Control-Allow-Methods",
        "GET, POST, PUT, PATCH, DELETE",
      );
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Authorization, Content-Type",
      );
      return res.status(204).end();
    }
    const ref = endpoint.split("/")[1];
    if (!/^[0-9a-f-]{36}$/.test(ref) || !req.headers.authorization)
      return fail(401, "Missing or invalid API key.");
    const pointer = await storage.get("links/" + ref + ".json", {
      access: "private",
      useCache: false,
    });
    if (!pointer) return fail(401, "Missing or invalid API key.");
    session = (await new Response(pointer.stream).json()).session;
  }
  const key = "workspaces/" + (session || randomUUID()) + ".json";
  const versionBefore =
    session && req.method !== "GET"
      ? await storage
          .head(key)
          .then((h) => h.etag)
          .catch((e) => {
            if (account && /not found|does not exist/i.test(e.message))
              return null;
            throw e;
          })
      : null;
  const saved = session
    ? await storage.get(key, {
        access: "private",
        useCache: false,
        headers: { "Accept-Encoding": "identity" },
      })
    : null;
  const version = versionBefore ?? saved?.blob?.etag;
  const projects = saved ? await new Response(saved.stream).json() : [];
  let changed = false;
  const app = routes({
    all: () => projects,
    guests: async () =>
      (await guestRows()).map(({ id, name }) => ({ id, name })),
    guest: async (id) => (await guestRows()).find((p) => p.id === id),
    trash(id, removed) {
      const p = projects.find((p) => p.id === id);
      if (removed) p.grant = null;
      p.removed = removed;
      p.updated = Date.now();
      changed = true;
    },
    access: (id) => projects.find((p) => p.id === id)?.grant,
    lookup: (ref) => projects.find((p) => p.grant?.ref === ref)?.grant,
    async authorize(id, grant) {
      const project = projects.find((p) => p.id === id);
      if (grant && !project.grant)
        await storage.put(
          "links/" + grant.ref + ".json",
          JSON.stringify({ session }),
          { access: "private", addRandomSuffix: false },
        );
      project.grant = grant ? { ...grant, id } : null;
      changed = true;
    },
    get: (id) =>
      projects.find((p) => !p.removed && String(p.id) === String(id)),
    list: () =>
      projects.filter((p) => !p.removed).map(({ id, name }) => ({ id, name })),
    save(id, [name, schema, dataset]) {
      if (projects.some((p) => p.name === name && p.id !== id))
        throw Error("UNIQUE");
      const project = {
        id: id || projects.length + 1,
        updated: Date.now(),
        name,
        schema,
        dataset,
      };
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
      Object.assign(
        projects.find((p) => p.id === id),
        { dataset, updated: Date.now() },
      );
      changed = true;
    },
  });
  try {
    const result = await app.inject({
      url: "/" + endpoint,
      method: req.method,
      headers: {
        authorization: req.headers.authorization || "",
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
