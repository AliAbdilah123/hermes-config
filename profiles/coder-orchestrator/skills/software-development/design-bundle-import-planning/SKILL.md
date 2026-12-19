---
name: design-bundle-import-planning
description: Import an external design bundle (Stitch/Figma HTML export, screen prototypes plus a design-system markdown) into a project's /designs directory and produce the implementation plan for updating the real codebase, including the separate plan/design review pages.
version: 1.0.0
author: Hermes Agent
metadata:
  hermes:
    tags: [design-import, planning, review-artifacts, ui-redesign, static-assets]
    related_skills: [plan, responsive-prototype-refinement, responsive-prototype-production-handoff]
---

# Design bundle import → repo placement → implementation plan

Use when the user uploads a design bundle (`.zip` of `*/code.html` screens, Stitch export,
Figma-to-HTML dump, or a design-system markdown) and asks to **put the files in the project's
`/designs` directory and create a plan to update the project as per the design**.

This is a planning task, not an implementation task. The deliverable is: design sources
committed under `designs/`, a canonical markdown plan, and two published review pages
(plan + design). Do not modify app code, schema, service, or deployment in this turn.

## 1. Intake

- List the archive before extracting. `python3 -c "import zipfile;[print(i.file_size,i.filename) for i in zipfile.ZipFile('b.zip').infolist()]"` — stdlib works when `unzip` is not installed; don't stall on the missing binary.
- Extract to `/tmp/<bundle>/`, never straight into the repo, so nothing stray is committed.
- Read the design-system markdown **completely**. It is the token contract (colors,
  typography scale, spacing, radii, elevation, motion, voice/terminology). Copy token values
  from that file, not from the HTML.
- Comprehend screens without dumping 80KB of markup:
  - prose/content: strip `<(style|script)>…</\1>` then `re.sub(r'<[^>]+>',' | ', …)`
  - layout: emit only `<header|main|aside|section|nav|div … class="…">` in document order
  - **read the inline `<script>` mock data.** A `const PROJECTS = {...}` / item array is the
    best available spec for the schema to propose: entity kinds, status vocabulary, endpoint
    paths, payload shape, trace lines, per-agent metadata. Mine it before inventing a model.
- Note which screens imply *new routes* vs. new panels inside one route; the plan must state
  which existing route each screen lands on.

## 2. Establish the target before repo placement

First determine whether the bundle belongs to an existing repository.

- Search likely project roots by the bundle/product name, but do not infer affiliation from a nearby repository, a convenient domain, or an available nginx route.
- If a target repository exists, inspect its real stack and seams before planning, then follow the existing-repository placement workflow below.
- If **no repository was supplied or found**, treat the work as a greenfield product plan. Save the canonical plan under the neutral home-level `~/docs/.hermes/plans/` collection, publish review pages through the neutral docs route, and state clearly that proposed stack and paths are assumptions pending approval.
- In greenfield mode, do not invent an existing-code gap table. Replace it with `Bundle capability | Proposed product behavior | MVP phase`, define domain semantics and invariants, and put repository location/stack in Open Questions.
- Do not copy reference files into an unrelated repository merely to satisfy the usual `designs/` convention. Preserve the uploaded archive in place; copy it into `<new-project>/designs/` only when implementation begins or the user explicitly requests repository creation.

### Existing-repository placement

- Copy verbatim: `<project>/designs/<screen_slug>/code.html` plus the design-system markdown at
  `designs/<design_system>.md`. Do not reformat, retheme, or "fix" the prototypes.
- Say plainly — in the plan and the final reply — that `designs/` is **reference only**:
  Tailwind CDN `<script>` tags, Google Fonts / Material Symbols links, and inline mock data
  must not enter the embedded app bundle. Icons become a local SVG sprite, fonts get
  self-hosted, styles are hand-ported onto CSS custom properties.
- Probe the static-asset seam before planning: a `go:embed static/*` server that only serves
  named files needs its allowlist extended for new CSS/JS/sprite/font paths. That allowlist is
  a real plan step, not a detail.
- Designs are usually untracked; state whether anything was committed rather than implying it.
- Verify the committed layout with `find designs -type f | sort`.

## 3. What makes the plan approvable

When an existing repository is established, land the mockup on the real codebase first—never write tasks against an imagined app. For greenfield work, explicitly label the architecture as proposed and use domain-level paths until the repository/stack is approved.

- Name real seams with file paths when they exist: static embedding/allowlist, route table, schema migration
  point (`user_version` chain in `store.Open()` for Go/SQLite, Alembic head, etc.),
  parsers/validators, existing provider clients.
- Build a **gap table**: `Area | Today | Gap vs design`. Readers approve faster from this than
  from prose, and it proves you inspected rather than guessed.
- Map each screen to a **feature group** (`F1…Fn`) with `outcome / backend+data / frontend /
  tests / phase tag` (`MVP`, `V1`, `V2`) so the user can approve a subset.
- Mark the heaviest group separately and recommend it last. Dashboards that grow a job runner
  (bounded worker pool, process supervision, retries, drain-on-shutdown) are a different risk
  class from CSS and lists; give them their own gate.
- Include an explicit **preserve-existing-behavior** group listing today's screens and flows by
  name. Without it the plan reads as a rewrite and the user stalls.
- Schema is additive only: next `user_version`, `CREATE TABLE IF NOT EXISTS`, no destructive
  DDL. For migration verification, copy the DB (`cp data/x.db /tmp/o.db`) and check
  `pragma user_version` on the copy — never on the live file.
- Keep to the ladder: stdlib clients mirroring an existing package, no unnecessary dependencies,
  and no Tailwind CDN/runtime copied from the prototype. Port styles through the app's real build
  and component system so the result stays CSP-friendly.
- **Honor the user's established UI framework default explicitly.** If Magic UI is the default,
  name it in the architecture, stack, feature groups, and implementation tasks—not merely as
  optional decoration. Use Magic UI as the visual/component layer and shadcn/Radix as the
  accessible interaction foundation where appropriate. Map bundle motifs to concrete components
  (for example Dot Pattern canvas, Magic Card nodes, Border Beam selection, Bento Grid analytics,
  Animated Circular Progress, and Dock navigation) while respecting reduced motion.
- **For complicated interaction mechanics, select a proven library before planning custom code.**
  Mindmaps, node graphs, rich editors, charts, schedulers, and similar surfaces require a brief
  library evaluation. Prefer a mature free/open-source package compatible with the chosen stack;
  verify its current package name, license, maintenance, and required mechanics. State exactly
  what the library owns versus what remains app-specific. For a React mindmap, React Flow
  (`@xyflow/react`, MIT) is a strong default for pan/zoom, edges, handles, dragging, selection,
  touch, custom nodes, and fit-view; the app should own domain invariants, persistence, visual
  node components, and an accessible tree/list fallback. Do not propose a custom canvas engine
  unless acceptance criteria prove the library insufficient.
- Unknowns go in **Open Questions** (token accounting without provider usage, secret storage by
  env vs. DB, provider/model choice, source of truth for a new entity). Never bury them as
  assumptions.
- End with an **Implementation gate** callout: approving the plan is not permission to
  implement, restart, or deploy.

## 4. Publication (two pages + browsable design sources)

Publish `docs/<slug>-plan.html` and `docs/<slug>-design.html`, cross-linked, per
`plan/references/review-doc-html-publication.md`. Design-specific additions:

- The design page is a **static mockup of the target app surface**, styled with the bundle's
  own tokens, plus a small review note outside the mockup. Don't let it become a docs page with
  a screenshot inside it.
- **Relative-link pitfall:** pages are served at `/prd/<slug>-plan.html` from a file living in
  `<project>/docs/`. A link written as `../designs/screen/code.html` resolves outside the
  served root and 404s publicly even though it works locally. Rewrite links to
  `designs/<screen>/code.html` **and** symlink the directory:
  ```sh
  sudo ln -sfn <project>/designs /usr/share/nginx/html/prds/designs
  ```
  then probe one mockup URL (`/prd/designs/<screen>/code.html` → 200). Or link the public screen
  URL directly.
- `chmod 644 docs/*.html`, `sudo ln -sfn` both page symlinks, and grep the *public* HTML body
  for section headings plus a couple of exact strings — HTTP 200 alone proves nothing.

## 5. Visual verification of the published pages

Render the published URL headlessly and actually look at the pixels; HTTP 200 hides pill
wrapping, column misalignment, and font fallback.

```sh
/home/ubuntu/.cache/ms-playwright/chromium-*/chrome-linux/chrome --headless=new \
  --disable-gpu --no-sandbox --hide-scrollbars --window-size=1500,1400 \
  --screenshot=/tmp/page.png https://<host>/prd/<slug>.html
```

Then inspect the PNG (vision) for: pane/rail alignment, table column alignment, status-pill
wrapping (`white-space:nowrap` on pills inside a narrow inspector column is a classic defect),
font fallback, contrast, and both themes. Fix, re-shoot, and only then report.

## 6. Final reply shape

Short and concrete: the file tree added, what the plan covers (feature groups, `user_version`
delta, new packages), the two public URLs, an explicit "nothing implemented / deployed /
committed" line, and the one decision you need (scope order). No essay.

## Pitfalls

- Pasting Tailwind CDN or Material Symbols into the app because the prototype uses them.
- Planning against the mockup instead of the repo: proposing tables/endpoints that already
  exist, or missing the static-asset allowlist that makes new files unreachable.
- Skipping the inline-script mock data and inventing an entity model the design already encodes.
- One giant feature group with no phase tags — the user cannot approve a subset and stalls.
- Publishing only the plan page and folding the mockup into it; two URLs are required when both
  planning and visual approval are asked for.
- `../designs/...` links that 404 publicly; unverified design-source links in an otherwise-200 page.
- Claiming visual verification from HTTP status, or from "screenshot bytes written".

See `references/stitch-design-bundle-case.md` for a worked example: bundle shape, token porting,
mock-data mining, and the gap-table/task breakdown produced for a Go + SQLite + vanilla-JS dashboard.
