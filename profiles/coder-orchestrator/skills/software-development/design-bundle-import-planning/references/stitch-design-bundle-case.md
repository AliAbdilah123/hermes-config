# Worked example: Stitch "HermesBridge" bundle → Go/SQLite dashboard plan

Concrete case for `design-bundle-import-planning`. Target: a Go binary with `go:embed static/*`,
a single `/api/...` switch handler, and SQLite schema defined inline in `store.Open()` as an
idempotent `CREATE TABLE IF NOT EXISTS` + `ALTER` chain ending at `PRAGMA user_version=N`.

## Bundle shape received

```
stitch_hermes_ai_orchestration_interface/
├── hermesbridge_design_system.md          # token contract (colors/type/spacing/radii/motion/voice)
└── <screen_slug>/code.html   × 4          # workspace, triage, subagent dashboard, API settings
```

Each `code.html` is ~23–87KB: `<script src="https://cdn.tailwindcss.com?plugins=…">`, an inline
`tailwind.config` mirroring the design-system tokens, a Google Fonts link, a Material Symbols
link, ~2KB of hand-written `.magic-*` keyframes, then markup carrying `data-component-id`,
`data-design-text-token`, and `data-stitch-vh` attributes, plus one large inline `<script>` with
the mock dataset.

## What each inspection pass produced

| Pass | Command | Yielded |
| --- | --- | --- |
| Token contract | read the markdown fully | zinc canvas `#FAFAFA`, card `#FFF`, ink `#09090B`, hairline `#E4E4E7`, indigo `#6366F1` only for active AI↔Hermes states; Inter + JetBrains Mono; 216/1fr/340 grid; 12/8/6px radii |
| Layout skeleton | regex the `<header|main|aside|section|nav|div class="…">` list in document order | three-pane shell, 3-up stat bento, filter tablist + selectable table, right inspector with 4 tabs, two modals (settings, create-item) |
| Content/prose | strip style/script, then tags | visible labels, section headings, empty-state copy, button verbs |
| **Mock data** | read the inline `<script>` | `PROJECTS` map: item `type` ∈ GOAL/FEATURE/TASK/BUG, `status` ∈ synced/routing/error/queued, per-item `endpoint` (`POST /hermes/v2/tasks`), `payload` object shape, `waves[]` with `mode: Parallel|Sequential`, `trace[]` strings, agent names + `tokens`/`latency` strings |

That mock data became the proposed schema almost 1:1 (`dispatch_log`, `planner_proposals`,
`proposal_waves`, `proposal_subtasks`, `settings`). Don't invent a model the design already wrote.

## Repo probes that changed the plan

- `grep -n 'embed\|static' internal/httpapi/api.go` → `//go:embed static/*` and a path check that
  only serves `/orchestrator-v4.js|css`, rewriting everything else to `/`. **New sprite, fonts, and
  v5 assets each need an allowlist entry** — that became a task step, not an afterthought.
- `grep -n 'CREATE TABLE\|user_version' internal/store/store.go` → schema lives in `Open()` as a
  chain up to `user_version=5`; `migrations/001_init.sql` is documentation only. So the plan
  appends v6/v7/v8 blocks in the same style instead of proposing a migration framework.
- `internal/projects/parser.go` → strict manifest with only `## Features`, `## Created`,
  `## Tasks`; other `##` sections land in `UnknownMarkdown`. New `## Goals`/`## Bugs` is a
  small additive parser change, but flag that projects with a mis-spelled section will now error.
- `internal/tasks/state.go` → version-checked status machine; reused verbatim as the pattern for
  proposal states (`proposed|approved|rejected`) and subtask run states.
- `systemctl cat <svc>` → env `EnvironmentFile`, `ProtectSystem=strict`, `ReadWritePaths=data`.
  Secrets-in-SQLite is a live decision because the DB is the only writable path; Open Questions
  must say so rather than silently choosing.

## Deliverable shape that worked

- Gap table `Area | Today | Gap vs design` (Shell, Data model, Manifest, Task state, Assets,
  Provider client). Six rows was enough to prove the inspection and drive approval.
- Seven feature groups F1…F7 with phase tags: F1 tokens/shell (MVP), F2 work items (MVP),
  F3 dispatch log + inspector (MVP), F4 planner client + triage (V1), F5 subagent pool (V2,
  its own gate), F6 settings (V1), F7 regression scope.
- 11 tasks, each with `Files:` lines, ordered steps, TDD pairs for behavior, and a migration task
  that verifies `user_version` on a **copy** of the DB.
- Explicit honesty notes that survived review: token counts render `—` when the provider returns
  no usage block; F5 turns a dashboard into a job runner and should be approved separately.

## Publication defects caught by screenshot review

- Status pill in the 340px inspector wrapped to two lines while the identical pill in the table
  stayed one line → `white-space:nowrap` on `.st`. Invisible to `curl` checks.
- `../designs/<screen>/code.html` links resolved fine on disk and 404'd from `/prd/`; fixed by
  rewriting to `designs/...` plus `sudo ln -sfn <project>/designs /usr/share/nginx/html/prds/designs`.
- Theme toggle labelled "Dark" read as an action rather than state → `Theme: light` / `Theme: dark`.
