# Single-membership tenancy migrations

Use this review checklist when introducing a workspace/book/household boundary where each user or phone identity may belong to only one tenant.

## Resolve the identity lifecycle first

A rule like “registration creates a default tenant” conflicts with “only registered users can be invited” when every registered user already belongs to a tenant. Choose an explicit lifecycle before writing SQL:

- Invitations may reserve an unregistered normalized identity (for example, a phone number).
- Registration atomically claims that pending invitation and joins its tenant.
- Only registrations without an invitation create a default tenant and seed default data.
- A global claim table or equivalent database constraint must ensure an identity is attached to at most one active membership **or** pending invitation, including under concurrent requests.
- Removing a member or cancelling an invitation releases the identity. Owner deletion/transfer should remain absent unless explicitly designed.

## Seed only newly created tenants

Do not run tenant bootstrap for an invited member. Accounts, default categories, balances, or other canonical defaults belong to the tenant—not each member. Separate these branches visibly:

1. Claim invitation → create membership only.
2. No invitation → create tenant + owner membership + defaults atomically.

After backfill, enforce tenant-level uniqueness for canonical defaults (for example, one active primary account and one default category per type/name). Preserve account-scoped uniqueness for custom records. Detect conflicting existing data before adding unique indexes; only deduplicate when the canonical row can be selected without guessing.

## Preserve legacy storage during boundary changes

Changing new object paths from `{userId}/...` to `{tenantId}/...` does not migrate old objects. Before replacing policies, choose one:

- Move/copy objects, update row paths, verify counts/checksums, then remove old objects; or
- Add a narrow transitional policy that parses a legacy user prefix safely and permits access only when both the legacy uploader and current actor belong to the same tenant. Writes/deletes still require owner/write role.

Document removal of the transitional branch after object migration. Verify shared readers can open historical objects and authorized writers can delete them without leaving orphans.

## Destructive-action guard

Never expose a one-click owner “leave/delete tenant” action when child financial or business records cascade. Defer owner departure/transfer/deletion unless its lifecycle, confirmation, reassignment, retention, and recovery are explicitly approved. Member leave and owner removal should release only that membership/identity claim.

## Migration review gate

Static source tests are useful but insufficient. Before release:

- Run an independent review of the complete migration and application diff.
- Check SQL execution order, trigger timing, variable/column ambiguity, grants, RLS recursion, security-definer search paths, and repeat/recovery behavior.
- Exercise migration and role/RLS behavior against a disposable or designated test database whenever credentials are available.
- Test owner, writer, reader, outsider, pending invitation claim, duplicate/concurrent identity claims, backfill, and legacy storage.
- Do not deploy application code before the required schema is successfully applied.

A green build plus regex-based migration tests is not a release signal; migration execution and public E2E remain required.
