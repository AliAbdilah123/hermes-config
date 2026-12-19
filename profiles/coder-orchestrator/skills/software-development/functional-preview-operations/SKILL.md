---
name: functional-preview-operations
description: Publish and maintain isolated, data-backed web application previews that remain usable for authentication, API calls, and review throughout the approval cycle.
version: 1.0.0
metadata:
  hermes:
    tags: [preview, spa, api, systemd, nginx, verification]
---

# Functional Preview Operations

## Use when

Use for review-stage web previews that require a frontend plus authentication, API data, writes, or other backend behavior. This complements project-specific preview-first and deployment skills.

## Durable runtime rule

A review URL must not depend on a chat-owned background process. If the preview needs an API, run it as a named restartable service—normally a dedicated systemd unit—with:

- a unique localhost port;
- the feature worktree as `WorkingDirectory`;
- an isolated preview database and uploads path;
- explicit preview-aware frontend/callback URLs;
- restart policy and startup at boot where previews are expected to remain reviewable.

A transient process is acceptable only during local diagnosis, never as the final shared preview runtime.

## Workflow

1. Build from a clean feature commit/worktree.
2. Create the preview database using SQLite `.backup` or `VACUUM INTO`; run `PRAGMA integrity_check` and check required auth/program records.
3. Build the frontend for the exact preview basename and API prefix.
4. Install/start the dedicated preview API service and verify its socket plus local health endpoint.
5. Give the preview its own subdomain vhost (`dev-<app>-<slug>` style) with `root` at the preview assets, a `/api/v1/` proxy to the isolated preview API, an `/uploads/` alias, and an SPA `try_files` fallback — never an in-app `/previews/<slug>/` path, which needs `sub_filter` asset rewriting and leaks deploy topology into user-facing URLs. Test configuration before reload, then prove the exact preview API URL returns JSON with the expected content type.
6. Verify the public health endpoint, unauthenticated data endpoint, login/session round trip, authenticated workspace/data route, deep-link SPA fallback, and JS/CSS MIME types. Use a real preview-safe account or sign-up flow; a rendered login form is not authentication evidence. Inspect the frontend auth client before automation: if it restores identity from local storage as well as cookies, seed the token and serialized user under the exact keys and shape used by the application, or use the real sign-in flow. A valid server cookie or plausible guessed storage keys may still redirect to sign-in without issuing a session request. For notification work, generate a representative event in the isolated database, verify its rendered body and relative time, assert raw machine timestamp fragments such as RFC3339 `T...Z` are absent when human-readable copy is required, click the item, and assert the exact resulting pathname. When asserting that an error label such as `Invalid Date` is absent, keep that literal out of fixture titles/bodies; otherwise whole-page text checks produce false failures. Inspect the API payload before changing frontend date formatting: unread/new records often differ through nullable fields such as `read_at`, and a Go `rows.Scan` error on an earlier SQL `NULL` can leave a later timestamp destination empty. Normalize nullable columns with `COALESCE` or `sql.NullString`, check scan errors, and include a regression fixture combining the nullable states. See `references/nullable-row-scan-notification-time.md` for the compact diagnosis, regression, and production-proof recipe.
7. Keep executing the verification chain continuously until complete or concretely blocked. Do not repeatedly report “still working,” “next I will,” or imply background activity when no process is running. Use status labels literally: `WORKING` only while a tool/delegate or concrete hands-on step is active; `VERIFYING` only while checks are actively running; `READY FOR REVIEW` only after publication plus exact public E2E; `STOPPED`/`BLOCKED` as soon as execution is inactive. Name the active step. When a background task finishes, resume fresh verification and publication without waiting for the user to say “continue.” If interrupted, state exactly what is complete, what is not, and whether anything is currently executing.
8. Recheck service activity immediately before sending the URL. After backend/frontend changes, do not claim restart or publication until the replacement process is listening and public health plus served asset hashes prove the new artifacts are active. Recheck after any gateway restart or long review delay. If the runtime was started through a chat-owned background process, replace it with the durable service before sharing—even if the process is currently healthy.
9. Record production asset identity before and after to prove isolation.

## Served-artifact truth

Never infer that a source edit reached the preview from a successful build or rsync. Inspect the public HTML to identify the exact served hashed bundles, then inspect those public bundles for stable semantic markers and CSS rules.

For removed labels or copy:

- search all active locale namespaces and legacy page variants, not only the component currently believed to render;
- remove rejected prefixes everywhere they can surface (current/legacy components, every locale, and test fixtures), rather than only from the first matching translation key;
- verify the served JavaScript contains the replacement and does not contain the removed string;
- verify the public CSS contains the intended hierarchy rule;
- use a genuinely new asset hash or cache-busted URL when CDN caching may preserve an older bundle.

For hierarchy feedback, identify the exact visible text the user names before editing CSS. Pages often have an eyebrow/section label plus a separate H1; enlarging the H1 does not satisfy “make Platform overview bigger” when the user means the literal `Platform overview` label. Inspect the rendered DOM/component relationship, scope the rule to that exact label, and verify its public CSS selector and computed size. Do not report nearby-title changes as completion.

If the user says a change is not updated, trace source → build output → deployed directory → public HTML asset names → public bundle contents before making another speculative edit.

## Payment and protected-upload verification

For checkout/payment previews, apply these boundaries before public E2E:

- Enforce each payment-method toggle before expensive parsing and re-read it inside the purchase transaction immediately before insertion; an in-flight request must not commit after the method is disabled.
- Validate a rejected-payment resubmission against the stored owner, tenant/program, package, intended session, payment method, and state. Never accept mutable intent fields that the server silently ignores.
- Route approval through the shared transaction-safe purchase finalizer. Verify no entitlement before approval and exactly one entitlement plus notification after duplicate approval attempts.
- With SQLite configured to one connection, fully consume and close outer result rows before per-record item/status queries. Leave a timed regression check for nested-query deadlocks.
- Protected images cannot use a plain `<img src>` when authentication depends on bearer headers. Fetch through the authenticated API client, render a blob object URL, and revoke it on close/unmount.
- Treat filesystem receipt storage and SQLite commits as a coordinated durability problem: use staged/finalized files with recovery cleanup, or transactional blob storage, before claiming crash safety.
- Assert mandated checkout copy in every supported locale. Type public payment-option bank accounts separately from richer admin DTOs.
- Reordering ordered records must update the complete ordering atomically (or swap/reindex affected records server-side); changing only one numeric position can create ties and no visible movement.

When the repository-wide test or lint gate fails, reproduce suspicious failures on a clean worktree from the same baseline before editing unrelated code. Report feature regressions, reproduced baseline failures, repository lint debt, and changed-file checks separately. Baseline debt does not excuse a feature failure, and build success is not lint or E2E success.

## Verification boundaries

Report these separately:

- service/runtime health;
- public API transport;
- authentication/session flow;
- required data loading;
- exact authenticated feature route and interaction;
- served visual/copy markers;
- production isolation.

HTTP 200 on the SPA, a rendered sign-in page, or a one-time API health check is not a functional preview.

### Completion language and review links

Use precise state labels:

- **Implemented:** code exists and local focused checks pass.
- **Publicly verified:** the exact public preview flow was exercised in a browser against the isolated API/database.
- **Deployed:** the approved change is integrated and verified on production.

For user-visible or transaction-flow fixes, do not stop at “implemented and pushed” when the user needs to evaluate behavior. Continue through publishing and public browser E2E verification, then include the exact public preview URL in the first completion-style response. If blocked, say “implemented, not yet publicly verified,” identify the missing gate, and do not call the work simply “fixed.” The user should not need to ask where the public link is.

For multi-role approval flows and notification-to-inbox navigation, follow `references/role-context-approval-notification-e2e.md`.

When browser auth is seeded rather than entered through the form, inspect the application’s actual local-storage keys and stored user shape first. A valid API token under guessed key names can silently redirect to sign-in and produce a misleading feature failure. Prefer a real sign-in round trip; if seeding is necessary, verify `/auth/session` and the authenticated page request after seeding.

## Worktree-backed application instances

When a worktree is intended to be a separately running application rather than only a review build:

- Keep worktree creation defaults independent from runtime behavior. If worktrees are opt-in, live-app support must not silently enable them by default.
- A filesystem path is not an application URL. Define a durable process, unique loopback port, stable public route, health check, logs, restart behavior, and lifecycle state.
- Route each instance on its own subdomain (`dev-<app>-<slug>.<domain>`); the wildcard `*.ahsanworks.com` certificate already covers this, so path routing is not needed. Include a stable ID in the slug to prevent collisions.
- Require project-level launch configuration instead of guessing arbitrary repository commands: optional build argv, required start argv, health path, safe environment entries, and base-path support. Use structured argv, not shell strings, at the trust boundary.
- Model `not configured`, `stopped`, `starting`, `live`, `unhealthy`, and `failed` explicitly. Never report an unhealthy or merely running process as live.
- Use durable isolated services (normally templated systemd units), unique loopback ports, bounded logs, resource limits, and narrowly scoped privilege for service/web-server operations.
- Permit members to view status/open apps; restrict start/restart/stop/log mutations according to the host application's role policy.
- State the runner ceiling. One HTTP process per worktree behind a subdomain vhost is a valid MVP; Docker Compose/multi-service apps, root-only hosting, and destructive cleanup are separate capabilities.
- Verify two instances concurrently and prove no port, route, process, asset, API, or mutable-data crossover. Also verify restart reconciliation, intentionally stopped state, and production isolation.

## Proposal correction pitfall

When a user corrects a preview proposal's default or lifecycle rule, update the canonical source and public review artifact everywhere: goal, architecture, task steps, API semantics, acceptance criteria, E2E, headings, badges, and open questions. Treat the correction as confirmed, preserve the implementation gate, and verify the public artifact contains the corrected phrase while the rejected assumption is absent; HTTP 200 alone is insufficient.

## Supabase projects missing a baseline migration

When a repository contains only incremental Supabase migrations and a new preview project is empty, do not mark historical migrations as applied or point the preview at production. Reconstruct a minimal baseline from application contracts, later migrations, and read-only schema metadata; independently review it; then prove it with a real clean replay on the preview project. Final migration state matters: later storage updates can undo MIME fixes, and table locks may require an explicit top-level transaction. After replay, require exact local/remote migration parity before publishing.

For the detailed reconstruction, security, replay-resume, systemd environment, and authenticated E2E checklist, see `references/supabase-empty-project-baseline-and-preview-cutover.md`.

## Framework-specific references

- For Next.js + Supabase previews behind systemd/nginx, including build-time public env names, systemd Node/PATH selection, CDN diagnosis, and OAuth callback allowlisting, see `references/nextjs-supabase-systemd-preview.md`.
- For the Komuna (Go + SQLite + Vite) preview on this host — exact vhost, port allocation, `VACUUM INTO` DB clone, nginx `sub_filter` basename injection, `platform_features` gating, and the build command that is not blocked by the tool guard — see `references/komuna-preview-environment.md`. Read it before publishing a Komuna preview; two of its steps (feature-flag enablement and basename injection) fail silently and produce a preview that serves a *neighbouring* page instead of the requested one.

## Pitfalls

- Publishing a preview from a shared worktree without rebasing on the fetched default branch first. A checkout 26 commits behind silently loses the migrations, feature-flag table, and UI primitives that the feature route depends on; the preview then "works" but shows stale app code. Fetch, confirm the default branch name from `origin/HEAD` (this repo uses `master`, not `main`), and work from a clean tree or worktree.
- Copying a production database into a preview and assuming the feature under review is reachable: platform feature flags are per-database rows, and products that default every non-core surface to **disabled** will render the parent route (or silently fall back to a neighbouring tab) instead of the gated page. Before concluding a component, route, or permission is broken, query the flag table and enable only the flag the review needs in the **preview** database.
- Letting hard-coded `Environment=NEXT_PUBLIC_*` entries in a systemd unit override preview values from its `EnvironmentFile`; remove duplicate overrides, rebuild, restart, and verify the public authenticated flow.
- Treating source-regex schema checks as migration execution evidence; they are contracts, while the release gate is a clean replay against the explicitly identified preview project.
- Sharing a preview backed by a terminal/background process that exits with the agent session.
- Assuming systemd resolves the same Node/npm pair as the interactive shell; verify the explicit runtime path before publishing.
- Guessing Supabase environment variable names from convention instead of inspecting the repository's client, server, and middleware modules.
- Calling a preview functional after checking only its login page.
- Updating one i18n key while duplicate active keys retain rejected numbered labels such as section-spec prefixes.
- Reusing a cached hashed asset and assuming rsync invalidates CDN content.
- Reporting browser verification without exercising login and the exact data-backed route.
