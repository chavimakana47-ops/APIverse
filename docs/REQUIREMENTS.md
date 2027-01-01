# Requirements

These are acceptance targets. See [progress](PROGRESS.md) for completed checks. The examples below describe the intended outcomes, including cases that still need verification.

## Problem

The project owner described a frontend that can be ready before its backend. Static fixtures can show a screen, but a checkout flow needs related records and persistent changes. How frequently teams maintain fixtures by hand and how much time they lose are unmeasured assumptions.

## Functional requirements

### F01 · Define entities

As a frontend developer, I want to add fields visually so I can model my forms.

Given a new model, when I save an Order with a required integer quantity and minimum 1, reopening the model shows both constraints. Duplicate field names or incompatible constraints highlight the field and leave the saved version unchanged.

### F02 · Connect entities

As a developer, I want to draw relationships so I can navigate connected data.

Given four entities, when I connect Customer–Profile (1:1), Customer–Order (1:N) and Order–Product (M:N), the diagram shows each cardinality after reload. A link to a deleted entity fails without leaving a partial connection.

### F03 · Generate and reset data

As a tester, I want repeatable data so I can reproduce a failure.

Given the README example, when I generate with seed 42 and two orders per customer, every order references a valid customer. Reset restores identical IDs and values. Requesting 11 mandatory one-to-one profiles for 10 customers fails before replacing the current dataset.

### F04 · Use generated endpoints

As a frontend developer, I want a base URL and a route list so I can connect my app.

Given a generated model, when I create a valid order, the API returns 201. List, detail and customer relationship reads include it. Updating it changes subsequent reads. Deleting it returns 204 and the next detail read returns 404. An unknown customer reference returns 422 without a write.

### F05 · Configure responses

As a developer, I want to preview each route's status and JSON shape so I can match the planned API.

Given an order list, when I select id and quantity and set a data envelope, preview and live reads show the same keys. Unknown fields and bodies on 204 responses block saving.

### F06 · Run scenarios

As a tester, I want to compare expected and observed statuses so I can spot validation gaps.

Given an expected 422, when I send quantity −1, the report records the input, expected status, actual status and verdict. A 201 fails the check. A timeout records a transport error with no invented status.

### F07 · Exercise failures

As a tester, I want controlled failures so I can check recovery.

Given a saved valid request, when I select invalid-input mode, the runner produces missing, null, wrong-type and below-minimum cases and records actual results. In response mode, a one-shot 503 affects only the selected read. The next read succeeds. Invalid settings leave chaos disabled and no injected response counts toward validation results.

## Quality and access

- N01 — Target a local p95 below 200 ms for 100 sequential reads of 20 orders from 1,000 records after five warm-ups. Record device, timings and seed. Disable injected delays. This target is unmeasured.
- N02 — Repeat the same generation twice with the same schema, seed, settings and generator version. Compare sorted records and require zero differences.
- Access — Assume one local owner. Only the editor session can change schemas, reset or inject faults. A connected app may read and mutate mock records only. Verify a runtime request to an editor operation returns 403 and changes nothing.

## Hosted features

- F08 — A guest can copy a project to a signed-in workspace without transferring the sharing key. Signing out restores access to the guest workspace.
- F09 — Read-only sharing rejects writes. Rotation or revocation invalidates the old key. Moving a project to Trash revokes access.
- F10 — A user can rename, duplicate, trash and restore projects. Duplicating a project excludes sharing keys and run history.

## Scope

The current app includes local and hosted modes. Google sign-in is in testing and Apple activation is paused. Live external backend comparisons and event simulation are [future work](ROADMAP.md).
