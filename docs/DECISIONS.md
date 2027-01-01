# Decision log

The latest decisions describe the implementation. Earlier entries retain the original design options.

## D06 — Organise APIverse by responsibility

Keep the browser code in client/, backend logic in server/ and automated checks in tests/. Vercel still enters through api/handler.js. Keep the existing database name, hosted domain and session keys so the rename does not disconnect existing users from their data.

## D05 — Support local and hosted projects

Local projects use SQLite. Hosted projects use private Blob snapshots per workspace. Both use the same route logic. Sharing grants scoped access to one project. Simultaneous collaborative editing remains outside the current design. This extends D01 and D04.

## D04 — First working slice
- Date and owner — 2026-12-30, APIverse project
- Status — Implemented for the prototype
- Context — A local frontend needs linked data before the full scenario engine exists.
- Alternatives — Implement all cardinalities together or prove one customer and order flow.
- Choice and reason — React Flow editor, Fastify GET routes and SQLite snapshots let the frontend read related data in one milestone.
- Consequences — Atomic regeneration is simple but each read parses the snapshot. The normalized design is still a target.
- Revisit when — Implementing writes or measuring large datasets.


## D01 — Local first release

- Date and owner — 2026-12-30, project owner for review
- Status — Proposed
- Context — A frontend needs working endpoints before the backend exists.
- Alternatives — Static files, local service or hosted service.
- Choice and reason — Use a local Node.js service and SQLite to support persistent edits and resets without deploying a server.
- Consequences — One developer can run the demo locally. Remote teammates cannot share it directly.
- Revisit when — A demo requires another device or simultaneous users.

## D02 — Generate from a shared model

- Date and owner — 2026-12-30, project owner for review
- Status — Proposed
- Context — Records, routes and response previews must agree.
- Alternatives — Maintain separate fixtures and route definitions or derive both from a versioned schema.
- Choice and reason — Derive both from the schema and store a seeded baseline to reproduce scenarios.
- Consequences — Model changes require revalidation and may invalidate saved scenarios.
- Revisit when — A real contract cannot be represented by the response mapping.

## D03 — Separate input tests and response faults

- Date and owner — 2026-12-30, project owner for review
- Status — Proposed
- Context — A forced 422 could hide a missing validation rule.
- Alternatives — Combine chaos results or classify runs by mode.
- Choice and reason — Disable overrides for invalid-input tests. Label injected responses separately.
- Consequences — Reports can distinguish observed behavior from simulated faults. Frontend recovery still needs observation.
- Revisit when — Automated browser assertions are added.
