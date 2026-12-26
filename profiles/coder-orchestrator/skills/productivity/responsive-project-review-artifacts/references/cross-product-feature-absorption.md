# Cross-product feature absorption planning

Use when a user wants an existing product to absorb capabilities from another product and review multiple design directions before implementation.

## Required workflow

1. Inspect both products' real source surfaces before planning:
   - target product: canonical domain model, routes, navigation shell, theme tokens, persistence, tests, and deployment constraints;
   - source product: routes, feature models, primary workflows, API client/contracts, and distinctive UI interactions.
2. Build a concept map with three explicit buckets:
   - **Keep:** target capabilities and product identity that remain canonical;
   - **Absorb:** source capabilities that fill genuine gaps;
   - **Reject:** duplicate entities, redundant workflows, source-specific shell/navigation, dependencies, and monolithic implementation patterns.
3. Prefer adapting source capabilities onto existing target entities over copying source data models. Example: habit UX can be presets over recurring todos and existing logs instead of introducing a second Habit entity.
4. Separate planning and visual review artifacts:
   - one public implementation-plan page;
   - three separate interactive prototype pages representing genuinely different product stances, not color variants;
   - cross-link every page so the user can compare them directly.
5. Design each prototype around a different dominant workflow, such as:
   - action-first daily command surface;
   - tool-first planning board;
   - reflection-first journal/analytics surface.
6. State a recommendation and its trade-off. Do not make the user infer which variant best fits the target product.
7. Group implementation by feature slice and sequence it so each phase can ship independently. Include schema/API/UI/tests, migration/backup compatibility, accessibility, responsive behavior, and public E2E.
8. Add an explicit implementation gate. Review artifacts and answers to design questions are not permission to modify or deploy the application.

## Prototype quality rules

- Match the target product's real shell and tokens; do not transplant the source product's sidebar or navigation merely because it contains the desired features.
- Each prototype must include one meaningful interaction and realistic data.
- Keep displayed metrics internally consistent with visible records (for example, `1 of 3` must not show `68%` unless clearly labeled as a weighted score).
- Distinguish controls, selected states, and informational status chips visually.
- Run deterministic HTML checks, public body-match verification, and rendered visual inspection. Fix contradictions found by visual QA, then rerun the final checks.

## Scope discipline

- Absorb capabilities, not implementation accidents.
- Avoid a migration promise until sample export data and mapping rules are available.
- Defer drag-and-drop when explicit accessible move actions satisfy V1.
- Avoid correlation claims when combining contextual metrics; align raw series first.
