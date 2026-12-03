# Reconstructing a Supabase baseline for an empty test project

Use when a repository has only incremental migrations, a new linked Supabase project is empty, and the original project is accessible only through application API credentials.

## Safe sequence

1. **Confirm the target before mutation.** Derive the project ref from the test `.env` URL, list accessible projects, link explicitly, and run `db push --dry-run`. Never assume changing runtime env files also changes the CLI-linked project.
2. **Treat a missing base relation as a baseline gap.** If the first incremental migration expects tables/types that do not exist, stop. Do not mark migrations applied or deploy a frontend that queries columns not yet present.
3. **Inspect the original read-only.** Query the original REST OpenAPI endpoint for schema metadata only, using the service credential without requesting table rows. Combine that metadata with:
   - all application `.from(...)`, RPC, and storage call sites;
   - every later migration in timestamp order;
   - existing tests and generated types, if present.
4. **Create one minimal baseline migration before the oldest incremental migration.** Include only required enums, tables, columns, FKs, indexes, RLS/policies, grants, bootstrap functions/triggers, and views. Harden `SECURITY DEFINER` functions with an empty `search_path` and schema-qualified objects/functions.
5. **Check cross-layer contracts.** Accepted upload MIME types must match the final storage-bucket allowlist. New-user bootstrap must create resources required by direct API/bot flows, not only resources lazily created by the web UI. Make bootstrap idempotent and concurrency-safe with database uniqueness.
6. **Test before replay.** Add the baseline contract test to the normal suite. Static source assertions are useful but are not migration execution evidence; the release gate is a clean replay against the disposable linked test project.
7. **Independent review before remote mutation.** Review baseline plus every subsequent migration for ordering, object dependencies, RLS/grants, function security, and data invariants.
8. **Replay only on the disposable project.** Apply all migrations, inspect migration history and required objects, then run app tests/build and authenticated public E2E. Production remains untouched unless separately approved.

## Account-scoping migration pitfall

When adding an account/workspace foreign key to legacy user-scoped records, never assign every record to the user's first account. Derive ownership from actual dependent rows. If one legacy record is used by multiple accounts, duplicate it per account, remap dependents, resolve unused records deterministically, assert that no invalid `NULL` remains, and validate the constraint. Add behavioral tests for same-account success, cross-account rejection, defaults shared as intended, and multi-account legacy remapping.

## Credential boundaries

Publishable and service-role API keys can expose REST metadata and application APIs but do not replace CLI/project access or a PostgreSQL connection for schema export. Never print secrets or fetch production rows while reconstructing a schema.