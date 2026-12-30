# Decision log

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
