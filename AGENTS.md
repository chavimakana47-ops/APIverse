# Instructions for coding assistants

Read README.md, AI_CONTEXT.md, docs/PROGRESS.md and the relevant design notes before editing. Inspect the working tree and preserve unrelated changes.

- Plan substantial changes and identify assumptions. Discuss new dependencies and changes to the proposed stack with the owner.
- Keep model validation, generation, route handling and scenario evaluation separate. Use synthetic fixtures only. Keep credentials and local datasets out of Git.
- Test relationship integrity after generation, updates and resets. Never count an injected response as proof that input validation works.
- Review changes before committing. Avoid destructive Git operations. Report checks, untested paths and changes to decisions or progress.

## Documentation checks

From the repository root, run `git diff --check` for tracked edits. For new files, compare the file list with README.md and resolve every relative Markdown link. Run `npm test`, `npm run build` and `npx playwright test` with Chrome installed.
