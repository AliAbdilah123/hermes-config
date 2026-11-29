# Generated implementation completeness gate

Use this before releasing a broad implementation produced by a coding agent.

A green legacy suite and the agent's completion report do not prove release readiness.

1. Build a requirement matrix. For every requested user-visible capability, identify the serving API route, authorization rule, frontend entry point/control, and focused test. A missing link means incomplete implementation.
2. Inspect the actual diff and new tests. Schema-existence and default-value smoke tests are insufficient for CRUD, payments, privacy, scheduling, uploads, or role matrices.
3. Exercise new routes and UI workflows. A pre-existing E2E suite can stay green while all new behavior is inaccessible.
4. For payments and background work, verify legal state transitions, idempotency/concurrency, automatic worker startup, and protection of internal endpoints—not merely registered handlers.
5. Do not deploy, commit as complete, or record a demo while requested features are backend-only, stubbed, or missing focused behavioral coverage.

Useful evidence table:

| Requirement | API | Authorization | UI entry point | Focused test | Public E2E |
|---|---|---|---|---|---|

Only mark a row complete when each applicable cell has fresh evidence.