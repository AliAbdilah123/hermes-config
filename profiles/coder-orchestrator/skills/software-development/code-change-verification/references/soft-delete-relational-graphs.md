# Verify soft deletion in relational hierarchies

Use when a delete action becomes archive/soft delete and preservation of descendants, edges, logs, or history is required.

## Invariants

- Archiving changes archival state and timestamps only; it does not delete rows, reparent children, rewrite relation endpoints, or renumber unrelated siblings.
- “Archive branch” marks descendants archived transactionally but keeps original parent/relation IDs.
- Active reads must hide descendants of an archived ancestor. Filtering only `status != archived` leaks active orphan rows; traverse recursively from active roots through active parents, or reject rows with any archived ancestor.
- Explicit history/admin reads return archived rows with original relationships.
- User-facing destructive copy says **Archive**, and distinguishes archiving one node from archiving the whole branch.

## Minimal verification

1. Archive a middle node: active tree contains neither it nor its descendants.
2. History query still returns the node, descendants, original parent IDs, relation rows, and logs.
3. Archive a branch: each member is archived while relationships remain unchanged.
4. Run full tests, typechecks, and build after the focused tests.
5. After deployment, check service health and fetch the public hashed bundle for a distinctive archive string; HTTP 200 alone is insufficient.

Reuse an existing archived status when it already models the state; do not introduce a redundant schema mechanism or migration.
