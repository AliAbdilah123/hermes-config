# Deployed Feature Control-Surface Verification

Use when a feature’s backend behavior exists but the user says it is absent from the live app.

## Failure pattern

A feature can be partially implemented and still be unusable:

- Domain/API logic, migrations, and sorting tests pass.
- UI controls exist only in dirty/uncommitted files, or were added after the last build.
- The service is healthy, but serves an older frontend artifact.
- Verification proves computed behavior, not that a user can configure or reach it.

Do not report the feature as deployed merely because backend tests pass or source code contains the intended controls.

## Verification sequence

1. **Define the complete user path**: where the user opens the feature, which controls configure it, how it is saved, and where its effect appears.
2. **Inspect repository state before claiming deployment**:
   - `git status --short --branch`
   - `git diff --stat`
   - compare `HEAD` with the source used by the current build.
3. **Check both halves of the contract**:
   - configuration surface persists the setting;
   - consuming surface displays/applies the setting.
4. **Build from the exact working tree intended for release**, then restart/redeploy the service.
5. **Verify the public authenticated route**, not only a login page, HTTP 200, local source, or backend endpoint. Confirm the controls are visible and complete a save/reload/effect round trip.
6. **Only then commit and report READY**. If unrelated untracked files remain, leave them untouched and mention them only if relevant.

## Minimal regression coverage

For a configurable priority/time-range feature, cover:

- Create form exposes base priority, effort, and “add range.”
- Edit hydrates existing ranges and can save changes.
- Save payload reaches the API and survives reload.
- Active range changes effective priority and ordering.
- Outside the range, base priority applies.
- Invalid or overlapping ranges show an actionable error.

## Reporting rule

If logic is deployed but its configuration UI is not, say **partially implemented, not available live**. Avoid “implemented and deployed” until the public user path is exercised end to end.
