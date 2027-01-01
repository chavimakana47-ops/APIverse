# Technology choices

The prototype uses the choices below. See D04 for current limitations. See [D01–D03](DECISIONS.md).

| Layer | Requirement | Options | Proposed choice | Trade-off |
|---|---|---|---|---|
| Frontend | Editable entity graph | React with React Flow or native SVG | React with React Flow | Less interaction code, extra dependency |
| Backend | Dynamic routes and validation | Fastify or Express | Fastify on Node.js with TypeScript | Shared types, extra schema mapping |
| Database | Atomic local resets | SQLite or PostgreSQL | SQLite | Simple local setup, limited concurrent writes |
| Data | Reproducible synthetic fields | Seeded Faker or handwritten fixtures | Seeded Faker with fixed reference dates | Pin version and control generation order |
| Tests | Compare HTTP results | Node test runner or Vitest | Node test runner | Fewer dependencies, separate browser checks |

## Evidence and experiments

The [repository](https://github.com/chavimakana47-ops/APIverse) had no Git refs at initial inspection. No existing application stack constrained the proposal. The generation and browser workflows passed. Performance remains unmeasured.

Prototype the README example. Compare two sorted generations, check invalid writes and measure [N01](REQUIREMENTS.md). Reconsider the graph library if keyboard editing is difficult, the storage layer if concurrent writers become necessary, and the generator if repeatability fails.
