# Technology choices

This is the stack used by [APIverse](https://github.com/chavimakana47-ops/APIverse). For exact package versions see the [lockfile](../package-lock.json).

| Area | Tools | What they do |
|---|---|---|
| Editor | React, TypeScript, React Flow, Zustand | Draw the schema and keep track of editor state |
| Appearance | CSS, Tailwind, Lucide | Style the layout, colours and icons |
| Development and build | Vite, TypeScript | Serve the editor locally, check types and bundle the frontend |
| Local backend | Node.js, Fastify, SQLite | Run JavaScript modules and persist local projects |
| Synthetic data | Faker | Generate repeatable sample values from a seed |
| Hosted backend | Vercel Functions, private Vercel Blob | Serve the API and persist workspace snapshots |
| Identity | SimpleWebAuthn, oauth4webapi, jose | Support passkeys, provider sign-in and Apple token handling |
| Tests | Node test runner, Playwright and Chrome | Check API rules and browser workflows |

SQLite keeps setup simple. Hosted snapshots make it easy to isolate workspaces but impose a size limit. Revisit storage after measuring [performance and concurrency](REQUIREMENTS.md). See the [decision log](DECISIONS.md) for context.
