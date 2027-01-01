# APIverse project context

Read this for a quick handover. The [README](README.md) explains how to run the app, the [progress log](docs/PROGRESS.md) records verified work and the [roadmap](docs/ROADMAP.md) describes ideas still under consideration.

## What works

Frontend developers can draw tables, set constraints, connect records with three relationship types and generate repeatable data. They can call the resulting endpoints, customise GET responses, save scenarios and inspect results. Dashboard actions include duplicate, rename, trash and restore.

A normal write changes stored rows. Test studio evaluates each scenario against a separate copy. Chaos Mode checks invalid inputs or simulates read failures. A simulated 503 tells us nothing about whether a real backend validates data.

## Where to work

- Start in [client/main.tsx](client/main.tsx) for the editor. Each major panel has its own component.
- Follow [server/routes.mjs](server/routes.mjs) to the generation, write and feature modules. Both environments share these rules.
- Local development uses Fastify and SQLite. Vercel uses [api/handler.js](api/handler.js) with private Blob storage. Guest and signed-in workspaces are separate. Share one project's mock API with a revocable key.
- Hosted sign-in supports GitHub, Google in testing and passkeys. Apple is on hold. Its simulated tests do not establish live access.
- APIverse was previously called Apify. Keep the existing host, database filename, session identifiers and fault header compatible unless a migration is planned.

## Next proposed milestone

Generate editable boundary cases from field rules. Virtual World Engine, time travel and Drift comparisons against authorised backends are proposals. The current runner targets project data only. No external testing or user scripts are enabled.

Follow [AGENTS.md](AGENTS.md) for checks and documentation updates.
