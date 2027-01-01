# Engineering practices

- Use singular model names such as Customer, plural route segments such as customers and camelCase fields such as customerId. Separate schema validation, generation, storage, HTTP handling and scenario reporting.
- Treat field definitions as data. Allow only supported types and operators. Never execute user expressions. Validate permissions, references and constraints on the server.
- Use synthetic records. Keep credentials, local database files and private request logs outside Git.
- Disable duplicate submissions while saving. Distinguish an empty collection from a failed request. Preserve input on error, show field-level feedback and offer a manual retry.
- Keep the generator version, seed, settings and schema revision with each run. Avoid wall-clock values in repeatable fixtures.

## Verification

From the repository root, run these in order.

1. `npm test` checks API behavior, storage isolation and simulated provider flows.
2. `npm run build` type-checks the React app and builds dist/.
3. `npx playwright test` runs Chrome against the built app with an in-memory database.
4. `git diff --check` checks unstaged changes. Use `git diff --cached --check` after staging. Review the file list for local data or secrets.

For changes to a [requirement](REQUIREMENTS.md), check both successful and rejected requests. Report any unverified cases, including performance, concurrent edits and live provider behavior. Keep the [progress log](PROGRESS.md) current.
