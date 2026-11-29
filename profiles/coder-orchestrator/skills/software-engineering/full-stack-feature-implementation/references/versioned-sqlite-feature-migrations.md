# Versioned SQLite feature migrations

Use this when adding persisted fields to an already-deployed SQLite application with checksum-verified migrations.

## Preserve migration history

- Never add the new column to an already-applied baseline migration or schema string. Doing so changes its checksum and can prevent the deployed service from starting with `checksum drift`.
- Add a new, append-only migration that uses the project's idempotent column helper (for example, `ensureColumn`).
- Fresh databases should reach the same schema by applying the unchanged baseline followed by the new migration.
- Exercise both paths when practical: a fresh test database and restart against a copy of an existing database.

## Avoid nested-query connection stalls

When enriching list results from junction tables:

1. Scan the primary query completely into memory.
2. Close its `rows` iterator.
3. Then run per-record enrichment queries, or replace them with one joined/batched query.

Do not issue nested queries while the outer `rows` remains open when SQLite has a small connection pool. The inner query can wait indefinitely for the connection held by the outer iterator, making an HTTP test appear to hang.

## Release verification

1. Run migration-focused and full backend tests.
2. Build the actual release artifact.
3. Restart the service and inspect status/journal immediately.
4. Probe local health, then the public health/page endpoint.
5. Only commit/push after the deployed service is healthy when the user's workflow requires deployment evidence.
