Delivery: small fixes now; plan complex work first. Implementations require rebuild/restart, deploy, public E2E, changelog, commit, push; READY only after E2E. Prefer test DBs for schema changes.
§
Coding: always use Codex; concise; no Docker; ask before worktrees. UI: shadcn/Radix/Base primitives + purposeful Magic UI effects; accessible/editable; one standout moment/page.
§
Komuna: “Simple product” is optional/default None; owned vouchers save without checkout and must persist/reselect after reload/edit. Simple forms hide manager/custom/stale values. Discovery keeps pricing/visibility. Exact visuals need public E2E.
§
Komuna preview: isolated route; production requires approval. After deploy remove preview/worktree/branch and verify remote master. Remove rejected previews; use real Xendit test invoices.
§
Komuna reports: verified WIB period; Mondays include Friday + unreported weekend.
§
Job UX: editable todos first; parallel columns; same-workspace jobs run sequentially; history grey. Done/blocked replies requeue last.
§
Paragentix: job detail page and modal have distinct purposes; never interchange.
§
Handoffs need no shell. Never expose secrets/tokens. Webhook reports need exact IDs/status.
§
Log every implementation and fix in each project's changelog.
§
In #p-orchestrator, assume the orchestrator project unless stated otherwise.