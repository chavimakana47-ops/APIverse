# Instructions for coding assistants

These instructions guide changes to APIverse. Read [the project overview](AI_CONTEXT.md) for current scope and [the roadmap](docs/ROADMAP.md) for proposals.

## Keeping the project understandable

- Put React views in client/, shared backend logic in server/, the hosted entry point in api/ and automated checks in tests/. Keep build and deployment settings at the root.
- Start each source file with a short comment explaining its responsibility. Describe JSON configuration in README.md because strict JSON cannot contain comments.
- When behavior or layout changes, update README.md, AI_CONTEXT.md and docs/PROGRESS.md in the same change. Record decisions, requirements, architecture, test instructions and roadmap changes in the corresponding guides. Update this file when working conventions change.
- Distinguish local checks, simulated providers and live verification. Keep deployed URLs, existing data and session identifiers compatible during refactors.

## Before editing

Read README.md, AI_CONTEXT.md, docs/PROGRESS.md and the relevant design notes before editing. Inspect the working tree and preserve unrelated changes.

- Plan substantial changes and identify assumptions. Discuss new dependencies and changes to the proposed stack with the owner.
- Keep model validation, generation, route handling and scenario evaluation separate. Use synthetic fixtures only. Keep credentials and local datasets out of Git.
- Test relationship integrity after generation, updates and resets. Never count an injected response as proof that input validation works.
- Review changes before committing. Avoid destructive Git operations. Report checks, untested paths and changes to decisions or progress.

## Documentation checks

From the repository root, run `git diff --check` for tracked edits. For new files, compare the file list with README.md and resolve every relative Markdown link. Run `npm test`, `npm run build` and `npx playwright test` with Chrome installed.
