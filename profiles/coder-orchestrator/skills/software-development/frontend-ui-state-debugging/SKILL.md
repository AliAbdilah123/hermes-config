---
name: frontend-ui-state-debugging
description: Diagnose React UI controls that appear inert, controlled/uncontrolled overlay state drift, and generic page failures caused by multiple concurrent queries.
---

# Frontend UI State Debugging

Use when a React UI button appears not to work, a modal/drawer does not open or hydrate, or a page backed by several requests collapses into a generic error.

## Core rule

Trace the complete state and data path before editing. An inert control is often a cross-component state-contract bug; a generic page error is not evidence that the renderer itself is broken.

## Workflow

1. Reproduce the exact interaction and inspect console/network evidence.
2. Trace event handler → parent state → child props → overlay open state or rendered branch.
3. For data pages, enumerate every query enabled for the current role and identify the exact failed endpoint/status/body.
4. Find a working controlled component or query aggregate in the same codebase.
5. Write one focused regression test before the fix.
6. Make the smallest root-boundary correction.
7. Verify open/close/reopen, hydration, save persistence, retry, role variants, and reload.

## Controlled overlay checks

- Conditional mounting does not imply that a Radix/shadcn dialog is open.
- A parent-driven edit flow should normally own `open` and clear the selected record on close.
- A component that supports trigger-based creation and parent-driven editing may support both controlled props and an internal uncontrolled fallback; do not create two separate forms.
- Test editing two different records sequentially so stale hydration is caught.

See `references/controlled-dialog-and-aggregate-query-failures.md` for concrete patterns.

## Responsive sidebar and drawer checks

- If the event handler changes state and `aria-expanded`, inspect the narrow-viewport CSS before changing React state ownership.
- Trace grid track width, clipping, overflow, pointer events, positioning, width, and z-index together; a rail can be logically open but visually zero-width and inert.
- Compare selector specificity. A plausible media-query override can exist and pass a source-text test while losing the cascade to a more specific base selector.
- In browser verification, click the **visible opener**, not an off-screen collapse control that remains in the hidden rail DOM.
- For production CSS changes, rebuild before restart and verify computed style plus bounding-box geometry at a mobile viewport; source assertions alone are insufficient.

See `references/responsive-sidebar-overlay-verification.md` for the compact diagnosis, overlay contract, and verification ladder.

## Aggregate-query checks

- Derive loading, error selection, and retry from the same role-aware set of enabled queries.
- Do not omit dependencies from Retry.
- Do not call privileged endpoints for ordinary users merely to simplify aggregation.
- Surface enough request-specific evidence to locate the failing dependency; do not guess a server fix from “Something went wrong.”

## Verification

- Focused interaction/regression test passes.
- Full typecheck/build and relevant tests pass.
- Browser interaction works without relevant console errors.
- Network evidence confirms the intended request and successful response.
- Saved changes persist after reload.

## Pitfalls

- Adding `setOpen(true)` in an unrelated child instead of correcting ownership.
- Mounting an edit dialog with private `open=false` and no trigger.
- Duplicating create and edit forms to avoid state control.
- Retrying only a subset of page dependencies.
- Masking a failed endpoint with optional chaining or fallback empty arrays.
