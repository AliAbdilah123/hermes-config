# Account-scoped data migrations and coupled releases

Use this when an existing user-scoped resource becomes account/workspace-scoped and the application will immediately query the new column.

## Migration design

1. Inventory every read/write consumer before changing the schema: UI queries, server actions, background jobs, bot/integration flows, transaction edits, and defaults.
2. Preserve globally reusable defaults explicitly. A common invariant is:
   - default rows: `account_id IS NULL`;
   - custom rows: `account_id IS NOT NULL` and the account belongs to the same user/tenant.
3. Backfill from actual historical relationships, not an arbitrary "first account":
   - derive distinct `(resource_id, account_id)` pairs from referencing records;
   - keep or create one scoped resource per used account;
   - preserve metadata when duplicating;
   - remap references before enabling compatibility triggers;
   - assign unused custom resources deterministically to an owned account, including archived accounts when ownership remains valid;
   - handle true orphans explicitly and document any deletion policy.
4. Add ownership and compatibility enforcement at the database boundary. Application filtering alone is not isolation.
5. Check for residual invalid rows, then `VALIDATE CONSTRAINT`; do not leave a `NOT VALID` constraint as the final invariant.
6. Make reruns/partial retries safe where practical: conditional DDL, deterministic target lookup, and conditional remapping.

## Behavioral verification

Source-string tests are insufficient. Leave a runnable model or database test covering:

- one legacy custom resource used by multiple accounts is duplicated and references remapped;
- unused custom resources receive deterministic scope;
- no custom resource remains unscoped;
- defaults remain available across accounts;
- same-account operations succeed;
- cross-account references fail.

## Post-migration import collisions

Once legacy rows stay unowned, a user's pre-auth JSON backup still contains those primary keys. Any import path that reuses IDs verbatim fails with `UNIQUE constraint failed: <table>.id` and, inside a transaction, wipes the freshly-inserted rows on rollback. Map incoming IDs to new ones when the ID is already taken, and remap child `parent_id`/`node_id`/foreign references through that map before validating the tree. `ponytail:`-style scope: only remap on collision; do not invent a general ID-migration framework.

## Coupled release gate

If the new application build queries a newly added column or depends on a new constraint, schema and application deployment are coupled.

Before announcing that UI work is about to go live, preflight both deployment paths and credentials:

- identify the production database project/link and migration command;
- confirm non-interactive database deployment credentials are available;
- confirm application hosting credentials and exact deploy command;
- dry-run or inspect pending migrations when supported.

Do not deploy the application first if old production schema would make its queries fail. Apply and verify the migration, deploy the application, then run public E2E. If credentials are missing, report the release blocker before implying the visible feature is imminent.
