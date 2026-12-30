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
