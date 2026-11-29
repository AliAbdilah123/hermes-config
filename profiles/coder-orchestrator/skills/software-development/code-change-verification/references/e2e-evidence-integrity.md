# E2E evidence integrity

Use when a release claim depends on browser, responsive, migration, or provider-flow E2E evidence.

## Browser claims

- A screenshot's dimensions prove only output dimensions. They do not prove authenticated navigation, interaction, visibility, responsive layout, or absence of overflow.
- For a mobile claim, launch a real browser at the target viewport, authenticate through the actual UI, navigate to the changed surface, perform at least one critical interaction, and assert the resulting state.
- Assert layout behavior directly, such as `document.documentElement.scrollWidth <= document.documentElement.clientWidth`, plus visibility/enabled state of the critical control.
- API-only `fetch` scripts are integration checks, not browser E2E. Label them accurately and supplement them when UI behavior is part of acceptance.

## Migration claims

- Test each migration against realistic data permitted by every earlier schema version, not only a clean database.
- When tightening a CHECK constraint or enum, normalize legacy values before copying into the constrained table. Include a fixture for every removed legacy value.
- Rerun migrations and verify foreign keys, row counts, and representative values after transformation.

## Provider and upload claims

- Do not use mocks that encode the implementation bug. Provider lookup fixtures must follow the provider's real correlation contract and reject missing amount, currency, external ID, or ownership fields.
- Image fixtures must be fully decodable files; header-only byte strings merely prove weak magic-byte checks.
- For ambiguous provider creation, force transport error, non-2xx, and malformed lookup responses and assert no second create occurs.

## Release interpretation

An increased E2E count is not evidence by itself. Review each new assertion for tautologies, synthetic success, and whether it crosses the real UI/provider/security boundary claimed by the requirement.
