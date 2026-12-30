# Roadmap

## Foundation

- [x] Draft the ten project documents.
- [ ] Review the scope, local access model and proposed stack with the owner.
- [x] Commit the reviewed documents and verify the commit.

## First release

1. **Model and generate (F01–F03).** Begin with customers and orders. Add profiles and products to demonstrate all three cardinalities. Repeat seed 42 and compare records.
2. **Connect a storefront (F04–F05).** Publish local routes, preview the JSON envelope and create, update and delete an order from a separate frontend.
3. **Test recovery (F06–F07).** Compare valid and invalid writes, inject one failed read, retry and restore the original dataset.

The demo passes when the [walkthrough](../README.md) works end to end, failed writes leave the data intact, injected failures are labeled separately and the [quality checks](REQUIREMENTS.md) pass.

## Later versions

- Export OpenAPI contracts if developers report manually duplicating route definitions.
- Consider shared workspaces if teammates need simultaneous access.
- Evaluate running saved scenarios against an authorized staging backend when teams need contract comparisons and can isolate test data.
