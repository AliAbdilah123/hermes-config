# Release approval gate review (uncommitted working tree)

Companion to the "Final approval gate review of uncommitted work" section. Use when the user asks for a final approve / changes-required decision on work that is not yet committed.

## Output contract

Users of this review format usually dictate it exactly. Honor it literally:

- Only concrete **blocking** findings, each with **severity** and **file:line**.
- No praise, no restating the diff, no re-listing what was already correct except as a short "Resolved" list tied to the fixing line.
- End with exactly one token, alone on the final line: `APPROVED` or `CHANGES REQUIRED`.
- Never emit APPROVED when a blocker was reproduced, and never emit CHANGES REQUIRED on hypotheses alone.
- Note file churn explicitly if the tree changed mid-review; a verdict against stale line numbers is worse than a slightly later verdict.

## Rule out cheaply first

Run these before the read-through — they often close the review or narrow it:

```bash
npm test 2>&1 | tail -30        # or the project's canonical command
npm run typecheck 2>&1 | tail -20
```

Passing tests prove only that the *tested* paths are intact. Green suites routinely coexist with the defects below because each test exercises one call, not a retry, a re-run, or a second day.

## Probe recipe: in-memory store / domain defects

Fastest path to hard evidence on scheduling, idempotency, timezone, and aggregation bugs. No server, no DB file, no writes into the repo (write the probe to `/tmp`).

```bash
cat > /tmp/probe1.ts <<'EOF'
import { createMemoryStore } from '/home/ubuntu/projects/<repo>/server/store.js';
import { runDueAutoLogs } from '/home/ubuntu/projects/<repo>/server/domain/auto-log.js';
const s = createMemoryStore();
// ... build state, call the real domain function twice, print resulting rows
EOF
cd /home/ubuntu/projects/<repo> && npx tsx /tmp/probe1.ts
```

Pitfalls:
- **Absolute import specifiers.** `tsx` resolves relative to the *probe's* directory (`/tmp`), so `./server/store.js` fails with `Cannot find module`. Use absolute paths to the repo modules.
- Import path keeps the `.js` extension even though the source is `.ts` (NodeNext ESM convention in these repos).
- Print *state*, not booleans: `logs.map(l => [l.localDate, l.source, l.note, l.value])` exposes phantom back-fill and duplicate rows instantly.
- Call the function **twice** (or in a loop) whenever the claim is about idempotency. A single call cannot fail an idempotency assertion.
- Advance the clock across day boundaries to test local-date handling; pass explicit `new Date('...Z')` values instead of `new Date()`.

## Probe recipe: live HTTP + browser session

For end-to-end claims (does the scheduler actually fire, does the UI double-submit):

1. Boot the API against a throwaway data dir so the review never touches real data:
   `DATA_DIR=/tmp/ggdata NODE_ENV=development PORT=8787 npx tsx server/index.ts` (background), then `curl -s localhost:8787/api/health`.
2. Register a throwaway account and keep the cookie: `curl -s -c jar.txt -X POST .../api/auth/register -d '{"email":"rev@example.com","password":"password123"}'`.
3. Drive the API with `-b jar.txt` and inspect `GET /api/export` — a single JSON dump is usually the cleanest evidence surface.
4. For UI behaviour, don't re-type credentials into the browser. Extract the session cookie from the jar and inject it over CDP:

```js
const token = readFileSync('/tmp/token.txt','utf8').trim();   // grep gg_session jar.txt | awk '{print $7}'
await send('Network.enable');
await send('Network.setCookie', { name: 'gg_session', value: token, domain: 'localhost', path: '/' });
```

5. Assert the user-visible symptom, not the handler: after a **double** `btn.click()`, read back the persisted rows and report `total` vs `target`. Double-click is the honest test for a "Log defaults" style button — a single click passes trivially.
6. To prove a *scheduled* defect, delete the row the scheduler wrote, wait one interval (`sleep 65` for a 60s timer), and dump state again. Re-creation is proof that Undo is not durable.

## Probe recipe: multi-viewport overflow

Reuse one CDP session; override metrics per size and check document scroll against viewport:

```js
await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 700, deviceScaleFactor: 1, mobile: true });
// then per route:
document.documentElement.scrollWidth > window.innerWidth + 1
```

- Sizes worth covering: 320, 390, 768, 1440.
- `documentElement.scrollWidth` proves there is no *page-level* overflow. Inner elements with `scrollWidth > clientWidth` under `overflow-x: auto` are intentional scroll containers (wide tables, xyflow canvas) — do NOT report those as blockers; say the overflow is contained.
- A clean sweep is a legitimate finding: "no document-level overflow on all four routes at all four widths".

## Defect catalog: recurrence, auto-log, aggregation

The highest-yield class for this kind of app. Check each explicitly:

1. **Back-fill ignores entity age.** A catch-up loop over the last N dates with no `createdAt` guard fabricates history for a todo created minutes ago. Probe: create todo, run catch-up, count rows.
2. **Back-fill rewrites settled days.** Re-evaluating past dates every tick "tops up" a day the user genuinely failed. Needs a closed-day cutoff (log date < today ⇒ never auto-log) — a dedupe index is not a substitute.
3. **Dedupe index scoped to `source='auto'` only.** Manual/`ai_confirmed` rows never collide, so auto + manual can both land and double the total. Also: a uniqueness constraint on `(date, note)` makes Undo non-durable — the scheduler re-creates the row on the next tick.
4. **"Log defaults" guard is `if (!logs.length)`.** Non-idempotent: it fires whenever *any* criterion is missing, posting the full target again, and does not serialize concurrent clicks. Guard on remaining reps + an in-flight flag.
5. **One log row per tap on a mutually-exclusive score.** Re-tapping a level appends instead of replacing, so sum/average double-count a single day's score while the UI shows only the last value.
6. **Empty-string optional time.** `rule.autoLogTime || '22:00'` turns a cleared `<input type="time">` into `''`, and `localTime < ''` is always false ⇒ fires at any hour. `??` plus a validity check, not `||`.
7. **Aggregation labels lie.** Columns labelled "per day" computed over the whole range, and mixing ordinal and reps rows so `highest`/`lowest` compare a score against a rep count. Verify with a two-kind fixture before trusting the number.
8. **Sub-second / midnight boundaries.** `hour: '2-digit', minute: '2-digit'` has no seconds; check `23:59:30` and the local-midnight rollover, and confirm the scheduler uses the *project* timezone rather than UTC.

## Severity calibration

- **HIGH**: silent data corruption or loss on a normal user path, reachable without unusual timing (phantom history, score inflation, undo that undoes nothing).
- **MEDIUM-HIGH / MEDIUM**: corruption requiring a second action or an edge input (double click, cleared time field).
- **LOW / nit**: duplicate React keys, label wording, cosmetic drift. Report these as non-blocking, in one line, and keep them out of the verdict justification.
