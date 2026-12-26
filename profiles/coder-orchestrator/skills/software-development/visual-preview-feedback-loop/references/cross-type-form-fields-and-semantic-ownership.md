# Cross-type form fields and semantic ownership

Use this when a field is requested for an entity that has multiple subtypes (for example, Goal vs Actionable Todo) and one subtype has its own nested settings.

## Failure pattern

A field is implemented inside the most behaviorally related subtype panel (for example, deadline dates inside todo recurrence). It passes a component test and may even work in one quick-create surface, but users cannot find it in the canonical create/edit form or cannot use it for sibling entity types.

## Required workflow

1. **Resolve ownership before coding.** Ask or infer whether the field belongs to the base entity or only one subtype. If the wording says “a todo” but the product’s canonical editor creates both goals and actionable todos, inspect both types and avoid assuming subtype ownership from the requested behavior alone.
2. **Map every form surface.** Trace quick-create, canonical create dialog, canonical edit dialog, and subtype configuration separately. A field visible in one is not proof for the others.
3. **Place by ownership.** Base-entity fields stay outside subtype-conditional JSX and persist in the base table/DTO. Subtype-only behavior may consume the base field without owning it.
4. **Separate storage from behavior.** Example: goals and todos can both store a deadline range, while only actionable todos use it to filter Today. Do not move storage into recurrence merely because recurrence consumes it.
5. **Test actual dialogs and both types.** Render the complete create/edit forms, assert the field is visible while each type is selected, then assert create/edit persistence. A standalone child-component test is insufficient.
6. **Verify the exact public flow.** Open the canonical public create and edit dialogs, keep the non-subtype option selected, and confirm the fields are visible. Then verify subtype-specific behavior independently.
7. **Correct wrong ownership cleanly.** Revert uncommitted placement attempts before reimplementation. For already persisted legacy values, add a narrow read fallback/migration path rather than maintaining two competing primary models.

## Minimal regression matrix

| Surface | Goal | Actionable todo |
|---|---:|---:|
| Create dialog field visible | yes | yes |
| Edit dialog hydrates/saves | yes | yes |
| Base DTO/import/export round-trip | yes | yes |
| Today filtering | no row | deadline + recurrence |

The key distinction is: **which records own the data** versus **which workflows act on it**.
