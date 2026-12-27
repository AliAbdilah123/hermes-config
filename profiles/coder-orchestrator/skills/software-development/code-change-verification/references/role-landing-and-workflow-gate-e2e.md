# Role landing routes and workflow gates in public E2E

Use when a role loses its dashboard, changes its default landing route, or gains a prerequisite gate such as opening a cashier shift.

## Required updates

1. Change the canonical role home helper and navigation together. Keep the retired route as a redirect so bookmarks do not break.
2. Update integration tests that asserted the retired page; test both the redirect and the replacement landing state.
3. Update public E2E role landing headings. A successful login can otherwise look broken only because the test still waits for the removed dashboard heading.
4. If the new landing page is intentionally locked behind a workflow prerequisite, have E2E satisfy that prerequisite through the public UI before testing downstream controls. Do not bypass the gate in fixtures or weaken production behavior.
5. Use exact accessible names for dialog dismissal. A new action such as `Close shift` can make a loose `{name: 'Close'}` selector ambiguous; prefer `Close dialog` or scope the selector to the dialog.
6. After deployment service restart, verify service readiness before probing localhost or running public E2E. A restart command returning does not guarantee the listener is ready yet.

## Minimal verification sequence

- Focused component/integration tests for redirect, locked state, open/close action, and unlocked state.
- Full frontend tests, production build, and lint.
- Deploy/restart, then confirm service active and public route returns HTTP 200.
- Run public E2E across every role/tenant account; treat stale landing and ambiguous selector failures as test-contract drift, not reasons to revert the product behavior.

## Data integrity boundary

Enforce a required operational gate twice:

- UI: disable or make the operation surface inert while explaining the prerequisite.
- Domain/store mutation: reject the transaction if called without the prerequisite.

The store guard prevents alternate UI paths or future regressions from creating unreconciled records.