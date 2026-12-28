# Tenant bootstrap across split stores

Use when tenant metadata lives in relational tables while tenant-owned product state lives in a JSON envelope/blob or separate store.

## Failure pattern

A tenant creation endpoint inserts the tenant row and access profiles, but does not initialize its product state. The tenant can log in and load the app, yet required configuration arrays are empty. UI symptoms can be misleading: a missing selector, disabled checkout, or “no types available” may look like a frontend rendering bug.

## Investigation

1. Trace the disabled UI prerequisite to the exact state field (for example `orderTypes`).
2. Inspect the affected tenant’s persisted state and compare it with a known-good tenant.
3. Trace tenant creation end to end: tenant row, access/profile records, and product-state envelope.
4. Check both new-tenant creation and startup migration/repair; fixing only one leaves existing tenants broken.

## Minimal durable fix

- Define one small initializer for required tenant state.
- In the create endpoint, write tenant metadata, profiles, and tenant state in one database transaction.
- Increment the state revision when the envelope changes.
- In migration, backfill only structurally missing required defaults. Preserve configured non-empty values and user data.
- For required enum/config lists, repair an empty list only when the product guarantees that every tenant must have defaults; otherwise empty may be intentional.

## Regression check

Create a tenant through the real API, fetch its tenant-scoped state, and assert the required defaults are present and usable. Then build, restart, and verify the affected public route at the reported mobile viewport. Run the broader public E2E suite afterward.

## Pitfalls

- Adding fallback buttons only in the frontend hides corrupt/incomplete persisted state.
- Updating seed data does not repair already-created tenants.
- A migration that overwrites every empty array can destroy intentional configuration; scope repair to required defaults.
- Committing metadata before state initialization can leave a half-created tenant after failure; transact the coupled writes.
