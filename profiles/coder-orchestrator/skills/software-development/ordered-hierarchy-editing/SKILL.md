---
name: ordered-hierarchy-editing
description: Implement ordered trees and hierarchy editors with deterministic layout, child/sibling/parent insertion, safe subtree deletion, node styling, and persisted structural verification.
version: 1.0.0
author: Hermes Agent
metadata:
  hermes:
    tags: [trees, hierarchy, graphs, ordering, react, persistence]
---

# Ordered Hierarchy Editing

Use for goal maps, outlines, org trees, and nested planners where users control hierarchy and sibling order while the application keeps a clean deterministic layout.

## Core workflow

1. Persist structure (`parent_id`, `sort_index`), not canvas coordinates.
2. Derive layout deterministically: depth selects the column; stable sibling traversal selects rows.
3. Disable free dragging when layout cleanliness is required. Expose explicit Order up/down actions that swap adjacent siblings.
4. Implement structural create actions with cycle-safe parent assignments.
5. Make deletion behavior explicit: preserve/reparent children or delete the entire subtree.
6. Validate node appearance values at the server trust boundary.
7. Verify both rendered behavior and persisted tree shape after public interactions.

See `references/ordered-tree-editing.md` for concrete mutation semantics, pitfalls, and verification checks.

## Critical pitfalls

- Deriving a node menu's reorder state from the globally selected node. Menus can open without selection changing; always inspect siblings of the action target.
- Creating an inserted parent beneath its future child. Create it beside the target under the old parent, then reparent the target beneath it.
- Calling fixed coordinates “ordering.” Ordering is structural and must survive deterministic relayout.
- Trusting browser color inputs without server validation.
- Treating a screenshot as proof that a structural mutation persisted; read the tree/API back.
- Splitting a multi-write structural operation without a transaction when partial failure can leave a stray node.

## Verification minimum

Test cycle rejection, parent insertion, sibling insertion/reorder, both delete choices, invalid styling input, and per-target menu enablement. Run the production build, deploy through the real path, exercise public desktop/mobile flows, and inspect persisted hierarchy afterward.
