# Architecture and data

## User journey

Draw a schema → preview generated rows → publish a local route list → connect a frontend → run a scenario → inspect results → reset.

## Request path

1. The editor previews the schema and generation counts. During generation it disables duplicate submissions and keeps the previous dataset available on failure.
2. The local server separates editor operations from runtime routes. Check the editor session for configuration changes. Restrict browser access to configured local origins. Validate every runtime write against the active schema.
3. Generate rows in dependency order, then create relationship links. Validate the entire dataset before switching the active snapshot in one transaction. Reject impossible required cycles with the affected field names.
4. Resolve a route against the active snapshot. Apply a selected one-shot read fault or perform normal validation and storage. Serialize the selected fields and record the observed status. Retry reads manually. Never automatically replay writes.

## Generated contract

For each collection, generate GET and POST on the collection and GET, PATCH and DELETE on its item path. Generate GET routes for connected records. Show method, path, request example, response preview and errors in the editor.

| Request | Example result |
|---|---|
| GET /api/customers/1/orders | 200 with the customer's orders, possibly an empty list |
| POST /api/orders | 201 with the created order |
| PATCH /api/orders/1 | 200 with updated fields |
| DELETE /api/orders/1 | 204 with an empty body |
| GET /api/orders/999999 | 404 when absent |

Example POST body for an order with one product

```json
{"customerId":1,"productIds":[3],"quantity":2}
```

Example response when quantity is below 1, with HTTP 422

```json
{"error":{"field":"quantity","message":"Quantity must be at least 1"}}
```

## Data model

| Entity | Primary key | Foreign keys | Constraints |
|---|---|---|---|
| Project | id | — | Name, seed, schema revision |
| EntityType | id | projectId | Unique route name per project |
| Field | id | entityTypeId | Unique name per type, typed rules |
| Relation | id | sourceTypeId, targetTypeId | Same project, valid cardinality |
| Record | id | entityTypeId | Typed JSON, version, unique public ID per type |
| Link | relationId, sourceId, targetId | Relation and two records | Enforce endpoint types and cardinality |
| Route | id | projectId, entityTypeId | Unique method and path per project |
| Scenario | id | routeId | Input, expected status, mode |
| Run | id | scenarioId | Seed, revision, input, observed status or transport error, verdict |

For Customer → Order, each order has one customer. Enforce uniqueness on the target for 1:N and both ends separately for 1:1. M:N permits multiple distinct pairs. Reject removal of a referenced parent with 409. Delete dependent link rows with an order in the same transaction.

Serialize writes and compare record versions to reject stale edits with 409. Store the generated baseline separately from mutable rows. Reset replaces rows and links together and preserves run history.

## Chaos Mode

Input tests mutate a copy of a valid request and send it through normal validation with response overrides disabled. Run each case on an isolated dataset copy. Response tests inject a selected delay, missing field or error on a matching read. Consume a one-shot rule atomically and label the run as simulated. The developer verifies the connected frontend's visible recovery separately.
