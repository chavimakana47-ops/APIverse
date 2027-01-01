# APIverse

APIverse lets frontend developers design a working mock API while the real backend is still being built. Define fields and relationships once, generate connected test records, then use the same dataset to exercise normal and failing requests.

## Find your way around

Try the [hosted app](https://apify-five.vercel.app/) or follow the local instructions below. See [what works today](docs/PROGRESS.md) and [what we might build next](docs/ROADMAP.md). Automatic scenario generation, the Virtual World Engine and Drift are proposed features.

| Folder | What to open |
|---|---|
| [client](client/) | Start with [main.tsx](client/main.tsx) for the visual editor. Dashboard manages projects, Runner sends requests, Sharing manages keys, FieldRules edits constraints, Chaos tests failures and Studio runs scenarios. |
| [server](server/) | Start with [server.mjs](server/server.mjs) for local startup and [routes.mjs](server/routes.mjs) for requests. Model generates data, rules checks field values and writes handles mutations. |
| [api](api/) | [handler.js](api/handler.js) connects the hosted site to the server logic and private storage. |
| [tests](tests/) | [test.mjs](tests/test.mjs) checks the API and [browser.spec.ts](tests/browser.spec.ts) exercises the interface. |
| [docs](docs/) | Read [how a request works](docs/ARCHITECTURE.md) or review the design and progress guides below. |

### Root files

- [index.html](index.html) loads the editor. [vite.config.js](vite.config.js) connects development requests to the local API.
- [package.json](package.json) lists scripts and dependencies. [package-lock.json](package-lock.json) pins installed versions for reproducible builds.
- [tsconfig.json](tsconfig.json) controls TypeScript checks. [playwright.config.ts](playwright.config.ts) launches the test server.
- [vercel.json](vercel.json) sends hosted editor, mock API and sharing requests to the Vercel handler.
- [.gitignore](.gitignore) keeps local data and generated output out of Git. The local database still uses the original filename `apify.sqlite` to preserve existing projects.

## Run the local prototype

Use Node 22.18 or newer in the Node 22 line. Run these commands in the repository folder.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173 and click **Generate data** to save the Storefront example with 100 users and 500 orders. Choose **Endpoints** to open live JSON. The first project exposes `GET /api/1/users`, `GET /api/1/orders/1` and `GET /api/1/users/1/orders`. Another local frontend can fetch these paths from http://127.0.0.1:3030.

Use **New project** for a blank schema. Add two tables, edit their fields, then connect one parent to many children. Generation saves the draft and replaces the project's previous records. The same seed and model recreate the same values. Unsaved changes disappear on reload. Keep this single-user prototype local and use synthetic data only. Projects live in apify.sqlite.

Run `npm test` for the API, then `npm run build` and `npx playwright test` for the Chrome flows. The browser suite uses a separate in-memory database and requires Google Chrome.

## Try the API

Open **Endpoints**, choose POST and select orders. Send the example body to add a row. Change userId to a missing user to see a 422 response. Use **Data explorer** to search the saved rows. A blank ID on GET returns the collection.

| Method | Example path | Behavior |
|---|---|---|
| POST | /api/1/orders | Create with required fields and foreign keys, returning 201 |
| PUT | /api/1/orders/1 | Replace all fields |
| PATCH | /api/1/orders/1 | Change only supplied fields |
| DELETE | /api/1/orders/1 | Remove a row, returning 204 |

IDs are server assigned. Unknown fields, wrong types and invalid references return 422. Missing rows return 404. Deleting a referenced parent returns 409. Status fields accept Pending, Shipped or Delivered. Dates use YYYY-MM-DD.

The diagram displays seed counts. The explorer displays live counts. Regenerating replaces API edits with seeded rows. Undo applies to unsaved schema edits only. Use this on a trusted local machine with synthetic records only. Local browser origins can change the mock data.

## Advanced schemas and Chaos Mode

Open a table and expand **Rules** under a field. Required controls whether the key can be omitted. Nullable permits explicit null. Unique ignores null and absent values. Defaults fill omitted values on creation and replacement. Numeric ranges are inclusive. Text fields can generate and accept a comma-separated list of allowed values.

Choose a relationship in the diagram. One-to-one uses a unique foreign key and needs at least as many source rows as target rows. One-to-many keeps a single parent ID. Many-to-many stores a nonempty array of distinct source IDs on each target. It generates up to two IDs per target and supports reads in both directions. Existing links default to one-to-many.

After generating data, open **Chaos Mode**. Input validation exercises PUT rules using a disposable copy of the first row. Expand a result to inspect its input. Response simulation injects 500, 503, delay or timeout into the selected GET requests only. The percentage is the probability per request. Neither mode edits the dataset.

## Test studio

Open **Test studio** after generating data.

1. In **Responses**, select a collection or single-record GET route. Pick fields and enter an optional envelope key such as `data`. Apply the response to publish it. Status 204 sends no body. Related-record reads, data explorer and validation checks still use the original records.
2. Create a scenario from the preview or open **Scenarios**. Choose a CRUD method, table and expected status. Optionally require a response path such as `data.0.id`. Save up to 30 cases per project. Run one or all against independent copies of the current dataset. Simulated writes never modify stored rows.
3. In **Analytics**, inspect the latest 100 checks, actual statuses, missing keys, pass rate and processing times. These measure server logic and exclude network latency and Chaos Mode injections.

Regeneration preserves scenarios and history. A response rule is dropped if its table or selected fields disappear. Review saved scenarios after renaming tables.

## Planned full release walkthrough

Imagine a store with customers, profiles, orders and products.

1. Give each customer one profile and many orders. Allow each order to contain several products and each product to appear in several orders.
2. Generate 10 customers, 10 profiles, 20 orders and 5 products with seed 42. Inspect the records before starting the mock server.
3. Connect the storefront to the local API. Fetch `GET /api/1/customers/1/orders` and display the orders assigned to customer 1.
4. Submit an order with a negative quantity. Compare the expected 422 with the status the server actually returns.
5. Simulate a 503 in Chaos Mode. Testing a separate storefront’s retry button remains a planned extension.

## Project status

This walkthrough describes the planned first release. The app supports all three relationship types, persistent CRUD operations and isolated Chaos Mode runs. GET response configuration and saved CRUD scenarios are available in Test studio. Automatic frontend recovery checks remain planned.

## Project guides

- [Requirements and acceptance criteria](docs/REQUIREMENTS.md) and [release roadmap](docs/ROADMAP.md)
- [Architecture and API examples](docs/ARCHITECTURE.md) and [technology comparison](docs/TECH_STACK.md)
- [Engineering practices](docs/BEST_PRACTICES.md), [decision log](docs/DECISIONS.md) and [progress](docs/PROGRESS.md)
- [AI context](AI_CONTEXT.md) and [coding assistant instructions](AGENTS.md)

## Share a mock API

1. Generate a project and open **Endpoints → Share API**. Sharing is off until you create a key.
2. Choose read-only or read/write and select **Create key**. Copy the key before leaving Endpoints. The key covers every mock table in this project, including future tables.
3. Copy the shared base URL and append a path such as `/users` or `/users/1/orders`. Send the key as an Authorization bearer token. Use the JavaScript example in the panel. No owner cookie is required.
4. **Rotate key** replaces the one active key and keeps the URL. **Revoke key** disables the link. Permission changes take effect on rotation.

Use synthetic data. Shared writes update the same dataset as the editor. Never commit a key or put it in a URL. Browser code exposes keys to its users. Keep private keys on a trusted server. A local link uses loopback and works only on that computer. Use the hosted app to share across devices. Keep access to your owner browser so you can revoke keys.

## Accounts and dashboard

On the production website, open **Projects** or **Sign in**. Google (test audience), GitHub and passkeys each create separate workspaces. Use the same provider and account or the same synced passkey to return on another device. Creating a new passkey creates a new workspace. There is no recovery flow for lost passkeys. Account sessions last seven days.

Existing guest projects remain separate. Use **Copy to account** to copy one into your signed-in workspace without moving its sharing key. Sign out to return to guest data. Save drafts before changing accounts because the switch refreshes open tabs.

Projects shows record counts, stored scenario checks, sharing status and recent changes. Duplicate copies records and scenarios without keys or run history. Trash revokes sharing and keeps a restorable copy that counts toward the storage limit.

Authentication is enabled on apify-five.vercel.app. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in protected production variables only. Redirects use /editor/auth/google/callback and /editor/auth/github/callback. Local development retains the single-user SQLite workspace.

## Hosted workspace

Vercel routes editor and API requests through a Node function and uses a private Vercel Blob store configured with BLOB_STORE_ID. Each guest browser gets an HTTP-only cookie on first save. Keep that cookie to retain access. Clearing cookies loses access, and opening an endpoint in another browser will not share the workspace. The hosted snapshot limit is 4 MB per workspace. Use synthetic data only. The local SQLite server remains available for cross-origin frontend development.

### Sign in with Apple

The Apple button appears when production has APPLE_CLIENT_ID (Services ID), APPLE_TEAM_ID, APPLE_KEY_ID and APPLE_PRIVATE_KEY (the Sign in with Apple .p8 key). Use protected server variables only. Associate the Services ID with an eligible primary App ID. Register apify-five.vercel.app and the exact return URL https://apify-five.vercel.app/editor/auth/apple/callback in Apple Developer. Redeploy after configuration. The server requests a code without profile scopes and uses the verified Apple subject to identify a separate workspace.
