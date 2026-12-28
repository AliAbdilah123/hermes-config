---
name: admin-crud-surface-planning
description: Plan administrative CRUD surfaces for tenants, users, roles, permissions, and other managed records in an existing product without unnecessary contract or schema churn.
version: 1.0.0
metadata:
  hermes:
    tags: [planning, admin, crud, authorization, tables, modals]
---

# Admin CRUD Surface Planning

Use when planning management pages for tenants, users, roles, permissions, or similar administrative records in an existing product.

## Inspection order

1. Inspect the current route, navigation, page, shared form/dialog components, API handlers, schema, authorization checks, and existing tests.
2. Verify whether the requested backend lifecycle already exists before proposing endpoints or migrations. A missing page does not imply a missing API.
3. Separate product-language changes from persistence changes. If the current contract is sound, prefer changing visible labels while retaining endpoint names, columns, IDs, and capability keys.
4. Identify the exact privileged scope. Distinguish global superadmin access from ordinary tenant-admin capabilities; a generic admin route guard is not sufficient for global operations.
5. Reuse the product's existing modal and table patterns. Do not add a table/form package for client-sized datasets when native state, semantic tables, and existing components suffice.

## Required plan details

For each management surface, specify:

- searchable fields;
- filter dimensions and values;
- sortable columns and ascending/descending behavior;
- semantic columns and row actions;
- primary creation trigger per managed entity/tab (ensure every tab in grouped management surfaces has an explicit create/add button);
- create/edit form location and lifecycle;
- enable/disable versus delete semantics;
- global shell synchronization (ensure mutations refresh shared contexts if the entity feeds topbar/sidebar selectors without full reload);
- loading, error, empty, and no-results states;
- responsive table behavior;
- keyboard/focus behavior for dialogs;
- authorization boundary and server-side enforcement;
- persistence/reload acceptance checks.

## Terminology-only migrations

When renaming a concept such as “Access Profiles” to “Roles”:

- enumerate all touched user-facing labels, headings, buttons, help text, empty states, and validation messages;
- explicitly list internal identifiers that remain unchanged for compatibility;
- add a UI assertion that obsolete terminology is absent;
- do not rename database tables or API paths merely for cosmetic consistency;
- postpone contract migration unless the old name causes a real domain mismatch outside presentation.

## Template-to-tenant copy lifecycles

When built-in roles, policies, catalogs, or settings are templates, do not model tenant usage as references to immutable global records unless inheritance is explicitly required.

- Persist global templates separately from tenant-owned copies.
- On tenant creation, copy the current templates into tenant-scoped records atomically and assign users/resources to those tenant record IDs.
- Tenant administrators with the relevant edit capability must see edit actions for copied records, including copies named Admin, Cashier, or other formerly “system” entries.
- Editing a tenant copy must not mutate the template or another tenant. Editing a template affects future copies only unless the product explicitly defines a separately approved propagation workflow.
- If an older implementation uses protected IDs such as `system:*`, migrate by creating one copy per tenant, remapping assignments, preserving template provenance for audit/debugging, and making the migration idempotent.
- Global template APIs and their UI tab require explicit global-superadmin authorization server-side; hiding the tab is not authorization.
- Test identity isolation, not only equal starting values: tenant A, tenant B, and the template must have distinct persisted IDs and independent post-edit values.

See `references/template-to-tenant-copy-model.md` for the implementation and acceptance checklist.

## Capability-gated CRUD with an immutable ledger

Applies to managed records whose *history* is the point: reservations, bookings, waits, holds, assignments. The record is deletable; its trail is not.

- Store the record and its audit trail in dedicated canonical tables, **not** in a whole-state JSON blob that the app rewrites wholesale. A blob cannot express "this row is immutable" and loses events on every concurrent write.
- Record the actor server-side from the authenticated session. Never accept `createdBy` / `updatedBy` / `actorId` from the request body — a test that sends a spoofed actor and asserts 201 with the session's identity is the cheapest proof.
- Enforce immutability in the database (`BEFORE UPDATE`/`BEFORE DELETE` triggers with `RAISE(ABORT, ...)`), not only in handlers. Assert it in a test that attempts a tampered UPDATE and expects a throw.
- One row per mutation with `action`, `before_json`, `after_json`, and timestamp. Delete writes `action='delete'`, `before=<snapshot>`, `after=NULL` — the deleted record must still be readable in the history page, including its customer name.
- Model the lifecycle as an explicit transition map, not a status enum: `{Upcoming:['Seated','Cancelled'], Seated:['Completed','Cancelled'], Completed:[], Cancelled:[]}`. Illegal transitions return 409 (not 400), and skipping a stage is a *transition* error, not a validation error.
- Gate the whole surface on **one capability**, not on role names, and add that capability to each system profile that should have it. Role-name checks (`role==='admin'`) silently exclude custom access profiles that legitimately hold the permission; a test that creates a custom profile with only the new capability and expects 200 is the proof.
- `/api/<entity>` for list+create, `/api/<entity>/:id` for edit+delete, `/api/<entity>/:id/status` for transitions, `/api/<entity>/history` for the trail. Every route re-checks capability, business scope, and CSRF on mutation — and looks records up by `(id, business_id)` so an ID cannot be moved across tenants (404, not 403).
- Front-end: a count banner on the operational page (`N active`) opening an accessible dialog is the right shape for "glanceable + manageable". Label the banner with `aria-label` containing the live count — it makes the count itself assertable from a browser test.
- Every control in a row needs a distinguishing accessible name (`Seat Rina`, not `Seat`); repeated `Edit`/`Delete` buttons across rows are untestable and hostile to screen readers.

See `references/capability-gated-crud-with-immutable-ledger.md` for schema, routes, transition map, and acceptance checks.

## Reversible status operations

Prefer reversible enable/disable over deletion when records anchor tenant or access history. Keep disabled records visible to authorized administrators while denying normal operational access. Specify whether disabling needs confirmation, what happens if the record is currently selected, and how the list refreshes after mutation.

## Review artifacts

When UI approval is required, publish separate plan and design pages. The design page must mirror the current application shell and tokens, show representative enabled/disabled and system/custom states, and demonstrate modal placement plus table controls. Label it clearly as a static design preview, not the live application.

## Minimal verification ladder

1. Focused frontend tests fail before implementation.
2. Route/navigation visibility tests cover privileged and non-privileged roles.
3. Backend tests cover authorization and lifecycle persistence.
4. Typecheck, lint, full frontend/backend tests, and build pass.
5. Rebuild/restart/deploy the real artifact.
6. Public E2E verifies search/filter/sort, modal keyboard behavior, lifecycle persistence, authorization, and browser console health.
7. Update the project changelog before commit/push.

## Pitfalls

- Do not infer missing backend support from missing frontend navigation.
- Do not let a UI rename trigger an unnecessary schema migration.
- Do not expose global operations through a shared tenant-admin capability without an explicit global-scope check.
- Do not call cards or status rows a “proper table”; specify semantic headers and concrete controls.
- Do not omit primary creation triggers from individual tabs in grouped/tabbed management views (e.g., adding "New role" on the roles tab but leaving "Users" with only row edits).
- Avoid ambiguous button names or scope modal submit actions during testing: when a modal opens, an identically named trigger and submit button (e.g., "Create user") will collide in document-level queries unless scoped via `within(dialog)` or given distinct intent (e.g., "Save user").
- Do not maintain isolated component-local state for entities that affect global shell controls; trigger shared store or context re-fetch on create/update/status toggle.
- Do not treat HTTP 200 alone as visual verification. If browser rendering cannot be inspected, report that limitation without blocking publication verification.

## Supporting reference

See `references/admin-management-checklist.md` for the compact inspection and acceptance checklist.
See `references/capability-gated-crud-with-immutable-ledger.md` for the schema, route table, transition map, validation and acceptance checks for managed records with a retained history.
