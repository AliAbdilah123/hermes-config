---
name: api-contract-evolution-planning
description: Plan and revise application API contracts when providers, endpoint boundaries, payload shapes, or single-versus-bulk semantics change, while removing superseded architecture and keeping review artifacts consistent.
version: 1.0.0
metadata:
  hermes:
    tags: [planning, api, contracts, provider, bulk-operations]
---

# API Contract Evolution Planning

Use when an implementation plan introduces or revises API endpoints, provider configuration, payload shapes, or generic single/bulk operations.

## Core workflow

1. Inspect the existing route, authorization, tenant, transaction, state-revision, and audit conventions before proposing a contract.
2. Write the exact method, URL-safe path, authentication/CSRF requirements, tenant source, content type, request schema, success response, and normalized errors.
3. When the user corrects the contract, treat it as an architectural decision—not a text rename. Propagate it through:
   - architecture and configuration summaries;
   - request/response examples;
   - data model and persistence assumptions;
   - implementation tasks and file targets;
   - tests, acceptance scenarios, risks, and deployment configuration;
   - canonical markdown and every published review artifact.
4. Remove superseded routes, draft IDs/tables, replay rules, lifecycle steps, and terminology. Do not preserve an obsolete persistence model beneath renamed headings.
5. Re-verify the canonical source and public artifact for exact new phrases and absence of stale phrases.

## Provider boundary

- Name backend environment variables exactly.
- Keep provider URL and secret backend-only.
- Missing configuration must return an honest unavailable response, never mock success.
- Include timeout, cancellation where practical, bounded input/output, strict structured-response validation, and normalized errors.
- Add explicit checks that URL/secret never appear in responses, frontend configuration, persisted business state, logs, or audit text.

## Generic single and bulk creation

When one endpoint accepts an array for both single and bulk creation:

- A one-element array is the single-create contract; larger arrays are bulk creation.
- Define empty-array and maximum-batch behavior.
- Validate every item before mutation.
- Commit all items atomically or none.
- Test duplicate entries within the batch, collisions with existing records, invalid middle members, tenant isolation, revision/concurrency conflict, audit behavior, and response ordering/created IDs.
- Prefer one generic endpoint over parallel feature-specific commit routes when both create the same canonical entity with the same authorization and validation.

## URL normalization

HTTP paths cannot contain literal spaces. If a requested label contains spaces, normalize it to a URL-safe path (usually hyphenated), mention that normalization briefly, and then use the normalized path consistently.

## Review-artifact verification

After edits, verify HTTP 200 and exact content markers for every new endpoint and environment variable. Also assert that old endpoints, obsolete tables, draft IDs, and superseded terms are absent. See `references/contract-revision-checklist.md`.

## User-editable URL segments (slug / handle / vanity path)

Adding `PATCH` support for a record's public URL segment looks like a one-field change and is not. Before writing the validator, answer these from the existing resolver, not from assumption:

1. **What does the public route already accept?** Trace the resolve function. A record lookup that matches `id OR stored_slug OR slugify(name)` accepts far more than the stored column. A uniqueness check that only queries the stored column therefore lets a new slug silently steal an existing record's route.
2. **Reject collisions on every accepted form.** Check the stored column for other records *and* compare against each other record's name-derived slug. Return distinct error codes (`slug_taken` vs `slug_conflicts_with_program_name`) so the UI can explain the actual conflict, and prove the route still lands on the original owner with a test that clears the other record's stored slug first — otherwise the test passes for the wrong reason.
3. **Distinguish "omitted" from "empty".** Use a pointer (`*string`) or equivalent tri-state so an absent field means "keep the current value" and an explicit empty string can mean "no change" or a clear rejection — never a silent overwrite of a working URL. Update with `slug=COALESCE(?,slug)` and assert that a save without the field leaves the slug intact.
4. **Validate against the same rule the resolver can produce.** Round-trip through the project's own slugify (`slugify(value) == value`) so only normalizable inputs are accepted; length-limit at the column's real ceiling.
5. **Exclude self on update.** Re-saving the record's own current slug must succeed; scope the uniqueness query with `id <> ?`.
6. **Document the accepted forms in the API reference.** Say explicitly that the path parameter accepts id, stored slug, and name-derived slug, and list the exact error codes — future callers otherwise assume only the stored slug resolves.

Leave surrounding slugs (product, package) untouched unless asked; a new constraint on one entity's slug does not imply the same rule elsewhere.

## Pitfalls

- Renaming endpoint headings while leaving old tasks and acceptance criteria intact.
- Keeping a temporary import-draft table after the revised flow no longer uses server-side drafts.
- Saying “supports bulk” without defining one-item behavior and atomic rollback.
- Putting provider secrets in client-visible capability/config endpoints.
- Treating a user’s invalid path spelling literally instead of safely normalizing it.
- Adding uniqueness to a new mutable identifier without re-reading the public route resolver; `id OR slug OR slugify(name)` lookups mean a stored-column-only uniqueness check lets one record shadow another's URL.
- Deserializing an optional mutable identifier into a plain `string`, so "field omitted" and "field explicitly empty" both become `""` and a routine settings save can wipe a working URL.
