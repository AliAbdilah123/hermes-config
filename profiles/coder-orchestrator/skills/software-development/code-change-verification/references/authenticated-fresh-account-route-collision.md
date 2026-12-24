# Authenticated fresh-account route verification

Use this after adding a parameterized detail route beside a reserved collection route, especially `/items/:id` beside `/items/today`, `/items/search`, or `/items/new`.

## Why unit/build checks are insufficient

A generic matcher such as `^/api/items/([^/]+)$` can capture `today` before the reserved handler runs. The application builds and detail tests pass, but the collection page returns a misleading domain error such as `Item not found`.

## Verification recipe

1. Create or use a disposable fresh account through the public deployment. Fresh seeded data exercises initialization, ownership, and reserved collection routes together.
2. Open the collection page and inspect its actual API response, not only the rendered shell.
3. Open a real item detail link from that page.
4. Verify edit/log controls on the detail route without nested interactive elements.
5. If a service was just restarted, wait for its listening/readiness signal before probing; `systemctl is-active` can become true before the socket accepts connections.

## Minimal prevention

Prefer unambiguous routing order or explicitly exclude reserved path segments from parameter matchers. Add an authenticated API regression asserting the reserved route returns 200 after registration. Keep a public E2E check because route ordering, reverse proxying, seeded data, and authentication interact only in the deployed application.

## Release rule

Do not declare READY from tests/build alone when the task changes routes or authenticated page flows. Public E2E must cover both the reserved collection route and one concrete detail route.