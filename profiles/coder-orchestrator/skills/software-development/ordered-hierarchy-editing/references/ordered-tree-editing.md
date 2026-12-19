# Ordered tree mutation semantics

## Data model and layout

Persist `parent_id` and `sort_index`. Derive positions from hierarchy: depth chooses the x-column; stable sibling order chooses traversal/row order. This makes the canvas repeatable and removes coordinate drift.

For Order up/down, query siblings ordered by `sort_index`, then swap the target with its adjacent sibling. Menu enablement must use the menu target's siblings—not a selected inspector node.

## Create operations

- **Child:** `parent_id = target.id`; append to the target's children.
- **Sibling:** `parent_id = target.parent_id`; insert at `target.sort_index + 1`, shifting later siblings atomically.
- **Parent:** create under `target.parent_id` at the target's current index, shift the target, then reparent target under the new node. Never create the new parent under the target first; the correct cycle guard will reject the subsequent reparent.

Use one transaction for create-plus-reparent in systems where partial failure would leave an unwanted node.

## Delete operations

Confirmation should name descendant count and offer:

- **Keep children:** reparent direct children to the deleted node's parent with stable new sibling indices, then archive/delete only the target.
- **Delete children too:** traverse and archive/delete the whole subtree.

If only one active root is allowed, root deletion cannot preserve children without a separate root-replacement rule. Archive rather than hard-delete where logs/history reference nodes.

## Appearance

Store nullable fill, border, and font colors. Validate strict color syntax server-side; discard or reject malformed values. Apply them with node-scoped CSS variables while retaining theme-token defaults when unset.

## Browser and persistence verification

Exercise real menu actions, including menu viewport collision behavior. After each structural interaction, read the API/tree back and assert parent IDs, ordering, and descendants. At mobile width, verify replacement navigation is actually clickable: fixed feature actions can occupy the same top-right pixels as a burger button even when both independently report visible. Test a real click, not only `display` or DOM presence.

Minimum checks:

1. cycle rejection;
2. `old parent -> inserted parent -> target`;
3. sibling insertion/reorder order;
4. keep-children reparenting;
5. subtree deletion;
6. malformed colors;
7. target-specific up/down disabled state;
8. desktop and mobile rendered flows plus persisted readback.
