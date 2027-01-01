# How APIverse works

Follow a request from the editor to the mock API and back. The same project rules run locally and on the hosted site.

## Generate a project

1. [The React editor](../client/main.tsx) collects tables, fields, relationships and a seed. The seed lets the generator repeat the same choices.
2. [The routes](../server/routes.mjs) receive the project definition. [The model generator](../server/model.mjs) checks it and creates linked rows using [field rules](../server/rules.mjs).
3. The storage adapter saves the schema and dataset. Regeneration replaces edits to the rows. The endpoint handlers use the current project definition without generating new server files.

## Follow a request

For the Storefront example, replace 1 with your project ID.

| Request | Result |
|---|---|
| GET /api/1/users/1/orders | Orders belonging to user 1 |
| POST /api/1/orders | 201 for a valid order, 422 for an invalid user reference |
| PUT /api/1/orders/1 | Replace a record |
| PATCH /api/1/orders/1 | Change selected fields |
| DELETE /api/1/orders/1 | 204 on success, 404 for a missing record |

[Write validation](../server/writes.mjs) checks field rules and references. Deleting a parent with dependent records returns 409. A one-to-one link uses a unique parent ID, a one-to-many link uses a parent ID that may repeat, and a many-to-many link stores distinct IDs in an array.

## Where data lives

| Environment | Entry point | Storage and access |
|---|---|---|
| Local | [Fastify](../server/api.mjs) | SQLite in apify.sqlite for a single local owner. Browser tests use memory. |
| Hosted | [Vercel handler](../api/handler.js) | Private Blob workspace for a guest browser or signed-in identity. The limit is 4 MB per workspace. |
| Shared API | [Sharing routes](../server/sharing-routes.mjs) | A bearer key grants read-only or read/write access to one project's mock routes. Rotation replaces the active key. |

## Three ways to test

- [Endpoints](../client/Runner.tsx) sends requests to the mock API. Successful writes persist.
- [Test studio](../server/studio-routes.mjs) applies GET response rules and runs saved assertions on independent copies. Analytics cover server processing, excluding network time.
- [Chaos Mode](../client/Chaos.tsx) tests invalid input on disposable data or simulates selected read failures, delays and timeouts. A developer still needs to check how the connected frontend recovers.
