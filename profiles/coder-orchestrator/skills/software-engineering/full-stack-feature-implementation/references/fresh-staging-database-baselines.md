# Fresh staging databases need a schema baseline

Use this when an application is switched to a new empty Supabase/Postgres project before testing schema-changing work.

## Preflight

1. Confirm the CLI is linked to the intended project by listing projects and showing the target name/reference.
2. Run migration history and a dry-run before any push.
3. Inspect the first migration: if it starts with `ALTER TABLE`, grants, or feature additions, the repository probably lacks its base schema.
4. Check the remote for prerequisite tables/types before applying incrementals.

## Safe rule

Do not push an incremental migration chain into an empty database when the chain does not create the foundational tables and enum types. A runtime `.env` pointing at the new database does not bootstrap its schema.

## Recovery paths

Prefer, in order:

1. Add a reviewed initial/baseline migration that creates the complete foundational schema, RLS, functions, and grants.
2. Export schema-only from the canonical database and review/sanitize it before importing into staging; never copy production rows or secrets merely to bootstrap tests.
3. Use an existing canonical schema dump if the project already maintains one.

After establishing the baseline, reconcile migration history rather than blindly replaying migrations already represented in the imported schema. Then dry-run, apply, inspect remote migration history, and exercise data isolation on staging before application deployment.

## Deployment ordering

When frontend/backend code reads a new column, apply and verify the compatible database migration before deploying that code. Do not deploy application code first when it would query a column absent from the live target.
