// Tests API behavior, project isolation and sign-in with synthetic data and simulated services.
import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server/api.mjs";
test("generate, traverse, reject bad links and restore seed", async (t) => {
  const app = createApp();
  t.after(() => app.close());
  const project = {
    name: "Shop",
    seed: 42,
    entities: [
      { name: "users", count: 100, fields: [{ name: "name", type: "Name" }] },
      { name: "orders", count: 500, fields: [] },
    ],
    links: [{ source: "users", target: "orders", key: "userId" }],
  };
  const save = (payload, headers = { "x-editor": "local" }) =>
    app.inject({ method: "POST", url: "/editor/projects", payload, headers });
  assert.equal((await save(project, {})).statusCode, 403);
  const id = (await save(project)).json().id;
  const get = async (path) =>
    (await app.inject("/api/" + id + "/" + path)).json();
  const users = await get("users");
  assert.equal(users.length, 100);
  const orders = await get("orders");
  assert.equal(orders.length, 500);
  assert.ok(orders.every((o) => users[o.userId - 1]?.id === o.userId));
  assert.deepEqual(
    await get("users/1/orders"),
    orders.filter((o) => o.userId === 1),
  );
  assert.equal((await app.inject("/api/" + id + "/users/101")).statusCode, 404);
  assert.equal(
    (
      await save({
        ...project,
        id,
        links: [{ ...project.links[0], key: "id" }],
      })
    ).statusCode,
    422,
  );
  assert.deepEqual(await get("orders"), orders);
  await save({ ...project, id, seed: 99 });
  assert.notDeepEqual(await get("users"), users);
  await save({ ...project, id });
  assert.deepEqual(await get("users"), users);
});
test("CRUD, browser preflight, foreign keys, rollback and regeneration", async (t) => {
  const app = createApp();
  t.after(() => app.close());
  const project = {
    name: "Shop",
    seed: 42,
    entities: [
      { name: "users", count: 2, fields: [] },
      {
        name: "orders",
        count: 1,
        fields: [{ name: "amount", type: "Decimal" }],
      },
    ],
    links: [{ source: "users", target: "orders", key: "userId" }],
  };
  const save = (payload) =>
    app.inject({
      method: "POST",
      url: "/editor/projects",
      payload,
      headers: { "x-editor": "local" },
    });
  const { id } = (await save(project)).json();
  const call = (method, path, payload) =>
    app.inject({
      method,
      url: "/api/" + id + "/" + path,
      payload,
      headers: { origin: "http://localhost:4000" },
    });
  const get = async (path) => (await call("GET", path)).json();
  const initial = await get("orders");
  assert.match(
    (await call("OPTIONS", "orders")).headers["access-control-allow-methods"],
    /PATCH/,
  );
  for (const body of [
    { amount: "5", userId: 1 },
    { amount: 10, userId: 300 },
    { amount: 1, userId: 1, id: 4 },
    {},
  ])
    assert.equal((await call("POST", "orders", body)).statusCode, 422);
  assert.deepEqual(await get("orders"), initial);
  const created = await call("POST", "orders", { amount: 25, userId: 2 });
  assert.equal(created.statusCode, 201);
  assert.deepEqual(await get("users/2/orders"), [created.json()]);
  assert.equal((await call("DELETE", "users/2")).statusCode, 409);
  assert.equal((await call("PUT", "orders/2", { amount: 32 })).statusCode, 422);
  assert.equal(
    (await call("PUT", "orders/2", { amount: 32, userId: 1 })).statusCode,
    200,
  );
  assert.deepEqual(await get("users/2/orders"), []);
  assert.equal(
    (await call("PATCH", "orders/2", { amount: 44 })).statusCode,
    200,
  );
  assert.deepEqual(await get("orders/2"), { id: 2, userId: 1, amount: 44 });
  assert.equal((await call("DELETE", "orders/2")).statusCode, 204);
  assert.equal((await call("GET", "orders/2")).statusCode, 404);
  await call("DELETE", "orders/1");
  await save({ ...project, id });
  assert.deepEqual(await get("orders"), initial);
});
test("hosted requests persist across instances and isolate browsers", async () => {
  const { serve } = await import("../api/handler.js");
  const store = new Map();
  const storage = {
    head: async () => ({ etag: "test" }),
    get: async (key) =>
      store.has(key)
        ? { stream: store.get(key), blob: { etag: "encoded-version" } }
        : null,
    put: async (key, value, options) => {
      if (store.has(key)) assert.equal(options.ifMatch, "test");
      store.set(key, value);
    },
  };
  let cookie = "";
  async function call(
    endpoint,
    method = "GET",
    body,
    authorization = "",
    expected = 200,
  ) {
    const res = {
      status(code) {
        this.code = code;
        return this;
      },
      setHeader(k, v) {
        if (k === "Set-Cookie") cookie = v.split(";")[0];
      },
      end(text) {
        this.value = text ? JSON.parse(text) : null;
      },
      json(value) {
        this.value = value;
      },
    };
    await serve(
      {
        method,
        query: { endpoint },
        body,
        headers: {
          authorization,
          cookie,
          "x-editor": "local",
          host: "example.com",
          origin: endpoint.startsWith("shared/")
            ? "https://client.example"
            : "https://example.com",
        },
      },
      res,
      storage,
    );
    if (expected >= 400) assert.equal(res.code, expected);
    else assert.ok(res.code < 300);
    return res.value;
  }
  assert.deepEqual(await call("editor/projects"), []);
  await call("editor/projects", "POST", {
    name: "demo",
    seed: 42,
    entities: [{ name: "items", fields: [], count: 1 }],
    links: [],
  });
  assert.equal((await call("editor/projects")).length, 1);
  await call("api/1/items", "POST", {});
  assert.equal((await call("api/1/items")).length, 2);
  await call("api/1/items/2", "DELETE");
  assert.equal((await call("api/1/items")).length, 1);
  const share = await call("editor/projects/1/sharing", "POST", {
    action: "issue",
    mode: "read",
  });
  const ownerCookie = cookie;
  cookie = "";
  const path = "shared/" + share.ref + "/items";
  const auth = "Bearer " + share.key;
  assert.equal((await call(path, "GET", undefined, auth)).length, 1);
  await call(path, "POST", {}, auth, 403);
  assert.equal(cookie, "");
  cookie = ownerCookie;
  await call("editor/projects/1/sharing", "POST", { action: "revoke" });
  cookie = "";
  await call(path, "GET", undefined, auth, 401);
  assert.deepEqual(await call("editor/projects"), []);
});
test("cardinality, constraints, isolated checks and faults", async (t) => {
  const app = createApp();
  t.after(() => app.close());
  const schema = {
    name: "advanced",
    seed: 12,
    entities: [
      {
        name: "users",
        count: 3,
        fields: [
          { name: "age", type: "Integer", min: 18, max: 20, unique: true },
        ],
      },
      {
        name: "profiles",
        count: 2,
        fields: [
          { name: "level", type: "Text", choices: ["A", "B"], default: "A" },
          { name: "note", type: "Text", nullable: true, required: false },
        ],
      },
      { name: "groups", count: 2, fields: [] },
    ],
    links: [
      { source: "users", target: "profiles", key: "userId", kind: "1:1" },
      { source: "users", target: "groups", key: "userIds", kind: "M:N" },
    ],
  };
  const call = (method, url, payload, headers = {}) =>
    app.inject({
      method,
      url,
      payload,
      headers: { "x-editor": "local", ...headers },
    });
  const save = () => call("POST", "/editor/projects", schema);
  const id = (await save()).json().id;
  const api = "/api/" + id + "/";
  const read = async (path) => (await call("GET", api + path)).json();
  const users = await read("users");
  assert.deepEqual(users.map((u) => u.age).sort(), [18, 19, 20]);
  assert.equal((await read("users/2/groups")).length, 2);
  assert.equal(
    (await call("POST", api + "users", { age: 17 })).statusCode,
    422,
  );
  assert.equal(
    (await call("POST", api + "users", { age: 18 })).statusCode,
    409,
  );
  assert.equal(
    (await call("POST", api + "profiles", { userId: 1 })).statusCode,
    409,
  );
  const profile = await call("POST", api + "profiles", {
    userId: 3,
    note: null,
  });
  assert.equal(profile.json().level, "A");
  assert.equal(
    (await call("PATCH", api + "profiles/3", { level: "Z" })).statusCode,
    422,
  );
  assert.equal(
    (await call("PATCH", api + "groups/1", { userIds: [1, 1] })).statusCode,
    422,
  );
  assert.equal(
    (await call("PATCH", api + "groups/1", { userIds: [3] })).statusCode,
    200,
  );
  assert.equal((await read("users/2/groups")).length, 1);
  assert.deepEqual(
    (await read("groups/1/users")).map((r) => r.id),
    [3],
  );
  assert.equal((await call("DELETE", api + "users/3")).statusCode, 409);
  assert.equal(
    (
      await call("POST", "/editor/projects/" + id + "/check", {
        table: "groups",
        id: 1,
        body: { userIds: [2] },
      })
    ).statusCode,
    200,
  );
  assert.deepEqual((await read("groups/1")).userIds, [3]);
  assert.equal(
    (await call("GET", api + "users", undefined, { "x-apify-fault": "503" }))
      .statusCode,
    503,
  );
  assert.deepEqual(await read("users"), users);
  schema.id = id;
  schema.entities[1].count = 4;
  assert.equal((await save()).statusCode, 422);
  assert.deepEqual((await read("groups/1")).userIds, [3]);
  schema.entities[1].count = 2;
  await save();
  assert.equal((await read("users/2/groups")).length, 2);
});
test("studio response rules, isolated CRUD scenarios, persistence and raw records", async (t) => {
  const app = createApp();
  t.after(() => app.close());
  const schema = {
    name: "Suite",
    seed: 42,
    entities: [
      { name: "users", count: 3, fields: [{ name: "name", type: "Name" }] },
    ],
    links: [],
  };
  const post = (url, payload) =>
    app.inject({
      method: "POST",
      url,
      payload,
      headers: { "x-editor": "local" },
    });
  const { id } = (await post("/editor/projects", schema)).json();
  const root = "/editor/projects/" + id;
  const studio = (action, item) => post(root + "/studio", { action, item });
  const api = "/api/" + id + "/users";
  const read = async (url) => (await app.inject(url)).json();
  const original = await read(api);
  const rule = {
    table: "users",
    fields: ["id"],
    scope: "list",
    status: 202,
    wrap: "data",
  };
  assert.equal(
    (await studio("apply", { ...rule, fields: ["missing"] })).statusCode,
    422,
  );
  assert.equal(
    (await studio("apply", { ...rule, status: 204 })).statusCode,
    422,
  );
  assert.equal((await studio("apply", rule)).statusCode, 200);
  assert.equal((await app.inject(api)).statusCode, 202);
  assert.deepEqual(
    (await read(api)).data,
    original.map(({ id }) => ({ id })),
  );
  assert.deepEqual(await read(root + "/rows/users"), original);
  const scenario = {
    name: "List",
    method: "GET",
    record: "",
    table: "users",
    expected: 202,
    path: "data.0.id",
  };
  for (const item of [
    scenario,
    { ...scenario, path: "data.0.name" },
    { ...scenario, method: "DELETE", record: "1", expected: 204, path: "" },
    { ...scenario, method: "POST", expected: 422, input: {}, path: "message" },
  ])
    assert.equal((await studio("save", item)).statusCode, 200);
  const results = (await studio("run")).json();
  assert.deepEqual(
    results.runs.map((r) => r.passed),
    [true, false, true, true],
  );
  assert.deepEqual(await read(api + "/1"), original[0]);
  await post("/editor/projects", { ...schema, id });
  assert.deepEqual(await read(root + "/studio"), results);
  await studio("reset", rule);
  assert.deepEqual(await read(api), original);
});
test("shared routes enforce scoped access, rotation and revocation", async (t) => {
  const app = createApp();
  t.after(() => app.close());
  const owner = (url, payload) =>
    app.inject({
      method: "POST",
      url,
      payload,
      headers: { "x-editor": "local" },
    });
  const create = (name) =>
    owner("/editor/projects", {
      name,
      seed: 1,
      entities: [{ name: "items", fields: [], count: 2 }],
      links: [],
    });
  await create("First");
  await create("Other");
  const manage = "/editor/projects/1/sharing";
  const issue = async (mode) =>
    (await owner(manage, { action: "issue", mode })).json();
  const read = await issue("read");
  const url = "/shared/" + read.ref + "/items";
  const call = (method, key, path = url, payload) =>
    app.inject({
      method,
      url: path,
      headers: {
        origin: "https://client.example",
        ...(key ? { authorization: "Bearer " + key } : {}),
      },
      payload,
    });
  assert.equal((await call("OPTIONS")).statusCode, 204);
  assert.equal((await call("GET")).statusCode, 401);
  assert.equal((await call("GET", read.key)).json().length, 2);
  assert.equal((await call("POST", read.key, url, {})).statusCode, 403);
  assert.equal((await app.inject(manage)).json().key, undefined);
  const write = await issue("write");
  assert.equal(write.ref, read.ref);
  assert.equal((await call("GET", read.key)).statusCode, 401);
  assert.equal((await call("POST", write.key, url, {})).statusCode, 201);
  assert.equal((await app.inject("/api/2/items")).json().length, 2);
  assert.equal((await call("DELETE", write.key, url + "/3")).statusCode, 204);
  await owner(manage, { action: "revoke" });
  assert.equal((await call("GET", write.key)).statusCode, 401);
});
test("project dashboard duplicates independently and disables sharing on trash", async (t) => {
  const app = createApp();
  t.after(() => app.close());
  const post = (url, payload) =>
    app.inject({
      method: "POST",
      url,
      payload,
      headers: { "x-editor": "local" },
    });
  const manage = (action, name) =>
    post("/editor/dashboard", { action, id: 1, name });
  const list = async () => (await app.inject("/editor/dashboard")).json().items;
  await post("/editor/projects", {
    name: "Original",
    entities: [{ name: "items", fields: [], count: 5 }],
    links: [],
    seed: 42,
  });
  const key = (
    await post("/editor/projects/1/sharing", { action: "issue", mode: "read" })
  ).json();
  assert.equal((await manage("copy", "Second")).json().id, 2);
  assert.equal((await list())[0].shared, false);
  assert.equal((await list())[0].rows, 5);
  assert.equal((await manage("rename", "Second")).statusCode, 409);
  await manage("rename", "Updated");
  await manage("trash");
  assert.equal((await app.inject("/api/1/items")).statusCode, 404);
  assert.equal((await app.inject("/api/2/items")).statusCode, 200);
  await manage("restore");
  assert.equal((await app.inject("/api/1/items")).json().length, 5);
  assert.equal(
    (
      await app.inject({
        url: "/shared/" + key.ref + "/items",
        headers: { authorization: "Bearer " + key.key },
      })
    ).statusCode,
    401,
  );
});
test("signed-in dashboard copies guest projects without keys and revokes sessions", async () => {
  const { serve } = await import("../api/handler.js");
  const { createHash, randomUUID } = await import("node:crypto");
  const host = "apify-five.vercel.app";
  const files = new Map();
  const storage = {
    head: async () => ({ etag: "v" }),
    get: async (k) =>
      files.has(k) ? { stream: files.get(k), blob: { etag: "v" } } : null,
    put: async (k, v) => files.set(k, v),
  };
  let cookie = "";
  async function call(endpoint, body) {
    const result = {
      setHeader(k, v) {
        if (k === "Set-Cookie" && typeof v === "string")
          cookie = v.split(";")[0];
      },
      status(status) {
        this.code = status;
        return this;
      },
      json(data) {
        this.data = data;
      },
      end(data) {
        this.data = JSON.parse(data);
      },
    };
    await serve(
      {
        method: body ? "POST" : "GET",
        headers: {
          host,
          origin: "https://" + host,
          cookie,
          "x-editor": "local",
        },
        query: { endpoint },
        body,
      },
      result,
      storage,
    );
    return result.data;
  }
  await call("editor/projects", {
    name: "Original",
    entities: [{ name: "items", fields: [], count: 5 }],
    links: [],
    seed: 42,
  });
  const guest = cookie,
    session = randomUUID();
  files.set(
    "sessions/" + createHash("sha256").update(session).digest("hex") + ".json",
    JSON.stringify({
      name: "Test",
      space: "account-" + randomUUID(),
      expires: Date.now() + 60000,
    }),
  );
  cookie += "; __Host-account=" + session;
  assert.equal((await call("editor/dashboard")).guests.length, 1);
  assert.equal((await call("editor/projects")).length, 0);
  await call("editor/dashboard", { action: "import", name: "Copy", id: 1 });
  cookie = "__Host-account=" + session;
  assert.equal((await call("editor/projects"))[0].name, "Copy");
  await call("editor/auth/logout", {});
  assert.deepEqual(await call("editor/projects"), []);
  cookie = guest;
  assert.equal((await call("editor/projects"))[0].name, "Original");
});
test("Apple sign-in exchanges a code and validates the returned identity", async () => {
  const { appleIdentity, appleConfig } = await import("../server/apple-auth.mjs");
  const { SignJWT, jwtVerify, generateKeyPair, exportPKCS8 } =
    await import("jose");
  assert.equal(appleConfig({}), null);
  const signing = await generateKeyPair("ES256", { extractable: true });
  const provider = await generateKeyPair("RS256");
  const config = appleConfig({
    APPLE_CLIENT_ID: "example.apify",
    APPLE_TEAM_ID: "TEAM",
    APPLE_KEY_ID: "TEST",
    APPLE_PRIVATE_KEY: await exportPKCS8(signing.privateKey),
  });
  const issuer = "https://appleid.apple.com";
  const input = {
    code: "sample",
    nonce: "challenge",
    config,
    redirect: "https://apify-five.vercel.app/editor/auth/apple/callback",
  };
  const request = async (url, { body }) => {
    assert.equal(url, issuer + "/auth/token");
    assert.equal(body.get("redirect_uri"), input.redirect);
    await jwtVerify(body.get("client_secret"), signing.publicKey, {
      audience: issuer,
      issuer: "TEAM",
      subject: config.clientId,
    });
    const id_token = await new SignJWT({ nonce: "challenge" })
      .setProtectedHeader({ alg: "RS256" })
      .setIssuer(issuer)
      .setSubject("apple-test")
      .setAudience(config.clientId)
      .setIssuedAt()
      .setExpirationTime("2m")
      .sign(provider.privateKey);
    return Response.json({ id_token });
  };
  assert.equal(
    await appleIdentity(input, provider.publicKey, request),
    "apple-test",
  );
  await assert.rejects(
    appleIdentity(
      { ...input, nonce: "different" },
      provider.publicKey,
      request,
    ),
    /Invalid Apple identity/,
  );
});
