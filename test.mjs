import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "./api.mjs";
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
  const { serve } = await import("./api/handler.js");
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
  async function call(endpoint, method = "GET", body) {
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
          cookie,
          "x-editor": "local",
          host: "example.com",
          origin: "https://example.com",
        },
      },
      res,
      storage,
    );
    assert.ok(res.code < 300, JSON.stringify(res.value));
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
  cookie = "";
  assert.deepEqual(await call("editor/projects"), []);
});
