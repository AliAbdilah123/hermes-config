---
name: stateful-collection-frontends
description: Implement and verify frontend collection screens with URL-persisted search/filter state, multi-selection, local export, partial-failure bulk actions, and explicit lazy detail enrichment.
version: 1.0.0
author: Hermes Agent
license: MIT
metadata:
  hermes:
    tags: [frontend, collections, url-state, bulk-actions, export, lazy-loading, tdd]
    related_skills: [test-driven-development, code-change-verification]
---
# Stateful Collection Frontends

## Contract

Use for list/detail features that combine search and repeated filters, browser-history restoration, stale-request protection, visible-page selection, local export, destructive actions, or quota-sensitive enrichment. Preserve accessibility and failure state; minimize dependencies and reuse existing API operations.

## TDD sequence

1. **API serialization:** Capture the real `Request`; assert repeated parameters with `URLSearchParams.getAll()`. `Object.fromEntries()` drops duplicate keys.
2. **Pure transformations:** Build export/serialization as a small pure helper. Test deterministic ordering, escaping, optional metadata, and separators before UI wiring.
3. **URL state:** Test mount restoration, forward/back restoration, repeated keys, and canonical URL writing.
4. **Async races:** Use deferred requests to prove older responses cannot replace newer state.
5. **Selection:** Test one row, all visible, and cleanup after paging/filtering/refresh. “All” means visible records unless explicitly specified otherwise.
6. **Destructive actions:** Test one confirmation, sequential requests, partial failure reporting, and retention of only failed selections.
7. **Lazy detail enrichment:** Prove initial render sends zero enrichment/provider requests, then test loading, error, one request per activation, and retry.

Prefer component/browser interaction tests. Source-text assertions are a fallback only when the repository lacks a component harness; keep them semantic and never weaken a test merely to bless requirement drift.

## Implementation rules

- Read state from the URL on mount and history navigation; write repeated filter values with `append()`.
- Protect result assignment with an incrementing request generation or cancellation mechanism.
- Render accessible checkbox groups, visible tags, and individually removable active filters.
- Generate downloads locally with platform `Blob`, object URLs, and a fixed safe filename unless requirements say otherwise.
- Reuse an existing owner-scoped, CSRF-protected single-delete endpoint sequentially before adding a bulk endpoint.
- After destructive partial failure, refresh data and keep only failed IDs selected with a visible error.
- Defer quota-sensitive/provider-backed detail work behind explicit user activation.
- When CRUD affects a global selector, keep one authoritative shared collection and one reload/invalidation path; page-local refreshes cannot update sibling UI.
- Once collections are mutable, public E2E should derive expected selector labels from the authenticated live API rather than frozen seed fixtures.

See `references/shared-entity-selector-staleness.md` for the diagnosis, minimal shared-store fix, and regression recipe.

## Grouped inline creation

When list, matrix, or Kanban groups need direct creation, reuse the canonical scoped create path, derive persisted defaults from existing group/drag mappings, and keep group shells visible when empty. Preserve retry text on failure and refresh canonical state after success.

See `references/grouped-inline-create-controls.md` for the compact implementation and verification pattern.

## Searchable chat-history collections

When converting a single-thread chat drawer into multiple durable threads, first verify whether transcripts are persisted or only an upstream session ID exists. Search over message bodies requires durable local message storage; make that contract change explicit. Use project/tenant-scoped server search, stable `(updated_at, id)` cursor pagination, stale-request protection, and restoration through the original upstream session. Route every New chat entry point through one complete reset function and create the durable thread on first send to avoid empty history rows.

See `references/searchable-chat-history.md` for the data model, new-thread semantics, restore flow, legacy-data boundary, and end-to-end verification recipe.

## Shared-tree safeguards

Respect assigned file ownership. Inspect scoped status before and after; never clean, revert, or overwrite another agent’s work. Run the repository’s canonical frontend tests, static checks, and production build after the final change.

## Reference

See `references/social-notes-example.md` for a concise worked contract.
