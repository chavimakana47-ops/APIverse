# Apify project context

Frontend developers need realistic, related data and repeatable failures while waiting for backend endpoints.

The first release covers visual modeling, seeded data, generated CRUD routes, configurable responses, status assertions and Chaos Mode on a local mock server. See [requirements](docs/REQUIREMENTS.md) and [progress](docs/PROGRESS.md).

React, TypeScript, Fastify and SQLite are [proposals](docs/DECISIONS.md), pending review. No application dependencies are installed.

The next milestone is a small customer and order prototype. Keep generated invalid requests separate from injected errors so test results remain meaningful. Defer hosted projects, external targets and arbitrary scripts.

Open question for the project owner — should the first demo support a frontend running on a separate device? The current design assumes one computer.

Refresh this summary when scope or implementation changes.
