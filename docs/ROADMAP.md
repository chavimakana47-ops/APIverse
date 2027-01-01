# APIverse roadmap

Use this page to distinguish available features from proposals. See [progress](PROGRESS.md) for evidence and [requirements](REQUIREMENTS.md) for acceptance examples.

## Available now

- Create related data, generate endpoints and try reads and writes.
- Configure GET responses, simulate read failures, validate inputs and run saved scenarios.
- Manage projects, sign in on the hosted site and share a project API.

## Suggested next milestone — automatic scenarios

Turn field rules into editable Test studio cases. For an integer from 18 to 60, try 17, 18, 60 and 61 while keeping other fields valid. Ask users which cases to save. Show the submitted input, expected status, observed status and any failure. Verify that the stored data is unchanged.

## Future experiments

1. **Virtual World Engine.** Start with a store where placing an order reduces stock. Run events against a simulated clock. Verify that pausing stops changes and the same seed reproduces the event sequence.
2. **Snapshots and replay.** Restore a checkpoint and compare the same orders under two payment failure rates. Keep each branch isolated.
3. **Drift.** Compare the expected response with a supplied JSON sample. Report missing keys and changed types. Before making live calls, design target permissions, secret handling and safe test isolation.

## Open work

- Measure the local latency target in [N01](REQUIREMENTS.md) and check concurrent edits.
- Test recovery in a separate frontend after a simulated failure.
- Google remains in testing. Apple activation is paused by request.
