# APIverse project context

Frontend developers need realistic, related data and repeatable failures while waiting for backend endpoints.

The first release covers visual modeling, seeded data, generated CRUD routes, configurable responses, status assertions and Chaos Mode on a local mock server. See [requirements](docs/REQUIREMENTS.md) and [progress](docs/PROGRESS.md).

The local prototype uses React, TypeScript, Fastify and SQLite. See [decisions](docs/DECISIONS.md).

The local runner supports validated CRUD operations. Test studio supports saved CRUD scenarios, GET response rules and per-project analytics. Keep generated invalid requests separate from injected errors so test results remain meaningful. The hosted app uses browser-specific private Blob storage. Shared project APIs accept scoped bearer keys. Running tests against third-party targets and arbitrary scripts remains out of scope.

Open question for the project owner — should the first demo support a frontend running on a separate device? The current design assumes one computer.

Refresh this summary when scope or implementation changes.
