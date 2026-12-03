# Supabase empty-project baseline reconstruction and preview cutover

Use when an application repository has only incremental Supabase migrations, the new preview project is empty, and the original project must remain read-only.

## Safe discovery

1. Compare the project ref in the preview environment with the original environment before any mutation.
2. Link Supabase CLI only to the empty preview project and confirm its name/ref in CLI output.
3. Run `supabase db push --remote --dry-run`. If the first migration assumes tables already exist, stop; do not manufacture migration-history entries.
4. Recover schema metadata from the original project read-only:
   - inspect application table/RPC/storage calls and all later migrations;
   - query the original PostgREST OpenAPI endpoint for schema metadata using an authorized key, without requesting table rows;
   - never print credentials or sampled user data.
5. Create one baseline migration timestamped before every incremental migration. Include only required enums, tables, columns, constraints, FKs, indexes, RLS policies, grants, bootstrap functions/triggers, and views.

A service-role key can access REST data but cannot export PostgreSQL policies, triggers, or full schema through the Supabase CLI. Prefer a personal access token/database connection when available; OpenAPI plus source inference is the constrained fallback.

## Baseline review checklist

Cross-check the baseline against every later migration and final application behavior, not merely object names:

- later migrations must find every referenced table/type/column/function;
- auth bootstrap must create all resources required by direct server/channel flows, not only resources lazily created by the web UI;
- bootstrap inserts must be idempotent and concurrency-safe (usually a targeted unique index plus `ON CONFLICT`);
- storage MIME types must match accepted application inputs in the **final** migration state—later bucket updates can silently remove an earlier MIME type;
- `SECURITY DEFINER` functions should use an empty trusted `search_path` and schema-qualified objects/functions;
- register baseline contract checks in the canonical test command.

Regex/source tests are useful contracts but are not migration execution evidence. The release gate is a real clean replay against the empty preview project.

## Remote replay and failure recovery

1. Push to the explicitly identified preview project only.
2. If replay stops, inspect migration history. Successfully applied migrations remain recorded; fix the failing migration and rerun so only pending migrations apply.
3. `LOCK TABLE` requires an explicit transaction when the CLI does not wrap migration files. Put the complete lock/backfill/constraint sequence inside one top-level `BEGIN; ... COMMIT;` and test that every lock occurs inside it.
4. After success, require `migration list --remote` to show exact local/remote parity.
5. Verify important final-state invariants through behavior or metadata, then build the application against preview credentials.

## Durable local publication

For a Next.js preview behind nginx:

- build with the preview `NEXT_PUBLIC_*` values;
- run with a dedicated systemd service and explicit loopback port;
- avoid stale hard-coded `Environment=NEXT_PUBLIC_*` lines overriding the service's `EnvironmentFile` test credentials;
- restart, wait for the exact route to return the expected status, and inspect service logs;
- verify loopback, hostname-routed origin, and public HTTPS separately.

## Public E2E

Use a dedicated preview user created in the preview database. If onboarding gates prevent reaching the changed dashboard, set only the minimum preview-safe profile state through the preview admin API. Exercise:

- real sign-in and authenticated root;
- requested mobile interaction and accessibility state;
- exact modal/action behavior;
- desktop preservation;
- public browser console/runtime health.

Delete or retain the fixture according to project policy. Never use production users or production data for preview E2E.
