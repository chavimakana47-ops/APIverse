# Progress log

Read the latest entry first. Older entries describe what was true at that milestone, including tasks that have since been completed.

## Current — APIverse rename and repository organisation

- Renamed the GitHub repository, local folder and application from Apify to APIverse. Preserved the existing deployment address, session identifiers and SQLite filename.
- Separated the React editor, server modules and tests. Kept the Vercel handler under api/. Added source summaries and a [project map](../README.md).
- Verified the new layout with nine Node tests, six Chrome workflows and a production build. The Apple identity test uses simulated responses. Live Apple setup is paused.
- Next proposed work is [automatic scenario generation](ROADMAP.md). Drift and the Virtual World Engine remain design ideas.

## 2026-12-31 — Accounts and project management

- Added hosted Google, GitHub and passkey authentication, guest project copies, account sessions and project statistics.
- Verified local project duplication, renaming, Trash, restore, sharing revocation and account isolation with simulated storage.
- Google is configured for a test audience. Local SQLite remains single-user.


## 2026-12-31 — Project sharing

- Added opt-in bearer keys, project-specific base URLs, permission selection, rotation and revocation.
- Tested separate browser access without owner cookies, rejected writes, successful writes and revoked keys.
- Limit — One active key per project. No automatic expiry.


## 2026-12-31 — Test studio

- Completed — GET projections and envelopes, saved CRUD scenarios, status and path checks, and recent run analytics.
- Evidence — Five API tests and four local Chrome workflows passed, including persistence after reload, a failing path assertion and isolated delete checks.
- Limits — No external targets, chained writes or automated frontend recovery checks.


## 2026-12-30 — Field rules, relationship types and Chaos Mode

- Added one-to-one and many-to-many links, field constraints, isolated validation comparisons and per-request response simulation.
- Tested relationship updates, blocked deletes, reset, failed generation, input validation and simulated faults.
- Next — Save reusable scenarios. Current reports last only while the panel is open.


## 2026-12-30 — Local CRUD and request panel

- Completed — Persistent POST, PUT, PATCH and DELETE, foreign key validation, request and response viewer, search and schema undo.
- Evidence — Two API tests and two Chrome tests passed, including a rejected order followed by a successful create and a 501-row preview.
- Remaining — Multi-writer conflict detection, custom response rules, scenario reports and Chaos Mode.
- Next — Add saved expected statuses and isolated invalid-input scenarios.

## 2026-12-30 — First local prototype

- Completed — Project selection, visual table editing, one-to-many keys, seeded generation, SQLite persistence, data preview and GET routes.
- Evidence — TypeScript and Vite build, API integration test and two Chrome workflows passed. Checked 100 users and 500 orders and created a school model from scratch.
- Remaining — CRUD writes, other relationship types, response rules, scenarios and chaos injection. No performance benchmark or multi-user access testing yet.
- Next — Implement validated order creation and test error responses. See D01 and D02.


## 2026-12-30 — Define the first APIverse release

- Completed — Drafted the ten planning documents covering visual modeling, relational data generation, mock endpoints and Chaos Mode.
- Evidence — The [requirements](REQUIREMENTS.md) describe F01–F07 and N01–N02. The [roadmap](ROADMAP.md) maps the features to a storefront demo.
- Still untested — All application behavior, technology choices and performance targets. No implementation exists yet.
- Open question — The owner should confirm whether a single-machine demo meets the first release needs.
- Next action — Prototype customer and order generation and verify repeatability with seed 42 after scope review.
- Related decisions — [D01–D03](DECISIONS.md), all proposed.

## Apple provider integration

- Implemented the sign-in redirect, token exchange, identity verification and conditional provider button. Tested a simulated provider response and nonce mismatch.
- Live Apple login depends on the Apple Developer web configuration and protected production credentials.
