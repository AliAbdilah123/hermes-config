# Repairing SQLite schema drift after a recorded migration

Use when runtime SQL fails with `no such column` even though the migration that should add it is already present in `schema_migrations`.

## Diagnosis

1. Reproduce the failing API endpoint and retain the exact SQL error.
2. Inspect the live table with `PRAGMA table_info(table_name)` or `.schema`; do not infer schema from source migration files.
3. Compare live columns with the query and migration ledger.
4. Confirm whether the historical migration is recorded. A recorded migration plus absent column is schema drift, not a frontend error.

## Safe repair

Add a new forward-only, idempotent repair migration. Do not edit the body/checksum of an already-recorded migration and do not delete migration-ledger rows in production.

The repair should call the project's existing `ensureColumn` equivalent for each required column. This safely handles both drifted databases and correctly migrated databases.

## Regression test

Create a migrated temporary database, remove the target columns to simulate drift, remove only the new repair migration's ledger row, rerun migration, and assert each column exists. Then exercise the endpoint/query that originally failed.

## Release verification

- Run backend tests.
- Build and restart the real service so startup executes the repair migration.
- Probe the formerly failing endpoint against the deployed database and require a successful response.
- Check service logs for migration/startup errors.

Do not paper over this failure with generic frontend error handling; repair the persisted schema contract.