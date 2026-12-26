# Dependency-free tidy-tree layout for mind maps

Use when a left-to-right tree assigns rows independently by depth and unrelated branches become visually interleaved or their edges cross other node groups.

## Root cause

A per-depth row counter does not reserve vertical space for a subtree. A shallow sibling can be placed inside the vertical span occupied by another sibling's descendants, even when traversal order is deterministic.

## Minimal layout rule

1. Group nodes by `parentId` and sort every sibling list by the persisted order plus stable tie-breakers.
2. Traverse children before their parent (post-order).
3. Give each leaf the next global vertical slot.
4. Place each parent at the midpoint between its first and last positioned direct child.
5. Advance horizontal position by depth only.
6. Process roots in stable order, then process any unplaced nodes so orphans remain visible.
7. Guard active and placed node IDs, or use an iterative stack, so malformed cycles and very deep trees cannot recurse forever.

This makes every subtree occupy a contiguous vertical band without adding Dagre/ELK for an ordinary tree.

## Focused invariants

Leave runnable checks for:

- sibling/root subtrees have non-overlapping vertical bands;
- every parent is centered between its first and last direct child;
- shuffled input produces the same positions;
- persisted sibling order controls leaf order;
- orphaned and cyclic nodes receive finite positions without hanging.

## Running-app verification

After build and publication/restart, open the exact populated public mind-map route and measure rendered node rectangles. Confirm sibling branches occupy distinct y-ranges, parent nodes sit between their child paths, no edge passes through an unrelated node, and fit-view leaves all nodes and handles inside the canvas. A fixture with only one branch cannot prove subtree separation.