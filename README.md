# Apify

Apify lets frontend developers design a working mock API while the real backend is still being built. Define fields and relationships once, generate connected test records, then use the same dataset to exercise normal and failing requests.

## Example walkthrough

Imagine a store with customers, profiles, orders and products.

1. Give each customer one profile and many orders. Allow each order to contain several products and each product to appear in several orders.
2. Generate 10 customers, 10 profiles, 20 orders and 5 products with seed 42. Inspect the records before starting the mock server.
3. Connect the storefront to the local API. Fetch `GET /api/customers/1/orders` and display the two orders assigned to customer 1.
4. Submit an order with a negative quantity. Compare the expected 422 with the status the server actually returns.
5. Switch on Chaos Mode to return a 503 on the next read. Check the storefront's retry button, retry successfully, then reset the dataset.

## Project status

This walkthrough describes the planned first release. The repository contains design documents only. No server or frontend is available to run yet.

## Start here

- [Requirements and acceptance criteria](docs/REQUIREMENTS.md) and [release roadmap](docs/ROADMAP.md)
- [Architecture and API examples](docs/ARCHITECTURE.md) and [technology comparison](docs/TECH_STACK.md)
- [Engineering practices](docs/BEST_PRACTICES.md), [decision log](docs/DECISIONS.md) and [progress](docs/PROGRESS.md)
- [AI context](AI_CONTEXT.md) and [coding assistant instructions](AGENTS.md)
