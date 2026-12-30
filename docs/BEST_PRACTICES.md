# Engineering practices

- Use singular model names such as Customer, plural route segments such as customers and camelCase fields such as customerId. Separate schema validation, generation, storage, HTTP handling and scenario reporting.
- Treat field definitions as data. Allow only supported types and operators. Never execute user expressions. Validate permissions, references and constraints on the server.
- Use synthetic records. Keep credentials, local database files and private request logs outside Git.
- Disable duplicate submissions while saving. Distinguish an empty collection from a failed request. Preserve input on error, show field-level feedback and offer a manual retry.
- Keep the generator version, seed, settings and schema revision with each run. Avoid wall-clock values in repeatable fixtures.

## Verification

For each [requirement](REQUIREMENTS.md), exercise the success and failure examples and check denied access for protected actions. Include rollback on failed generation, competing edits and clearing a one-shot fault. Verify keyboard access to relationship editing.

Review staged files and explain generated changes before committing. Check document links and scope now. Record lint, test and build commands once they have actually run.
