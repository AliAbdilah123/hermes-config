---
name: coding-agent-delegation-readiness
description: Preflight and safely launch named external coding CLIs/models before promising delegated implementation.
version: 1.0.0
metadata:
  hermes:
    tags: [coding-agents, delegation, cli, preflight, orchestration]
---

# Coding Agent Delegation Readiness

Use when a user requires implementation through a named external coding CLI/model (Codex, Claude Code, OpenCode, or similar), especially with a requested reasoning level or speed tier.

## Preflight before announcing delegation

1. Resolve the exact CLI binary and version.
2. Check authentication without exposing tokens.
3. Run a cheap one-line probe using the **exact requested model, reasoning variant, and service/speed tier**.
4. Treat login and model-cache presence as insufficient: an authenticated account may have exhausted quota.
5. Only tell the user the agent is working after startup output confirms the model accepted the task. A background process handle proves only that a process launched.
6. Preserve router catalog prefixes exactly (for example, `cx/gpt-*`) in both the readiness probe and full launch. A bare downstream model name can select a different provider or credential pool even when the prefixed catalog entry is healthy.
7. If a preflight or wrong-route launch fails, verify the repository still has the expected branch, unchanged `HEAD`, and no new dirty paths before retrying. Report the corrected route rather than presenting a transient routing failure as an implementation failure.
8. If preflight fails, report the concrete blocker immediately and offer verified alternatives; do not launch the full task first.

Example readiness probe pattern:

```bash
printf '%s\n' 'Respond exactly: READY' | \
  <cli> <run-command> --model <exact-model> <reasoning/speed flags> -
```

## CLI flag compatibility before long launches

After the cheap model probe, inspect the installed CLI's subcommand help (for example, `codex exec --help`) before launching the full job. Automation flags and their placement can change across releases: a documented `--full-auto` may be replaced by `--approve-for-me`, `-a never`, or a bypass flag, and top-level flags may need to precede `exec`. Use only flags rendered by the installed binary.

If a launch fails during argument parsing, verify the repository still has the expected branch, unchanged `HEAD`, and no new dirty paths. Correct the invocation from local help and re-run the cheap probe before announcing active work. For bounded background jobs, enable one-shot completion notification; a process handle alone does not prove the model accepted the goal, so confirm startup output names the expected model/provider and shows the task was received.

## Reliable multiline prompts

Long prompts with quotes, backticks, or shell-sensitive text should go through stdin rather than one giant argv string:

```bash
python3 - <<'PY' | <cli> <run-command> <flags> -
print('''<multiline task prompt>''')
PY
```

This avoids prompt-loss failures such as “No prompt provided.”

## Capability and quota inventory

When asked what agents/models are available, distinguish four states:

- installed,
- authenticated,
- model identifier accepted,
- quota/request currently usable.

For a direct quota question, inspect the quota authority the user names first (for example a local routing dashboard), rather than opening the downstream coding CLI and treating session context as account quota. Discover the local service and its quota endpoint/UI; if authentication is required, reuse an existing authenticated session when available or ask only for the credential needed to continue. A process launch, active model label, and “100% context left” are not evidence of remaining rolling or weekly allowance.

Report only models and quota values actually confirmed by the authoritative CLI, API, or dashboard. Do not infer a full catalog or allowance from one active model or config file.

Provider-specific references:

- Quota probing: `references/9router-quota-checks.md`
- Codex custom-provider routing, stale dashboard-applied model IDs, authentication, compatibility errors, secret-safe fingerprint probes, and verification: `references/9router-codex-provider-setup.md`

## Execution handoff

Before promising the delivery boundary, preflight the repository as well as the coding CLI:

1. Record the current branch, `HEAD`, dirty/untracked paths, and configured remotes.
2. Classify untracked plan/review artifacts created during planning as task-owned; preserve them across branch creation and stage them explicitly rather than treating them as unrelated dirt.
3. Verify remote **write access**, not merely that a remote URL exists, before promising a push. Use a non-mutating permission check where the host supports one; otherwise state that push access is unverified until the actual push. If unavailable, report the boundary early but continue local implementation, verification, commit, and authorized deployment where possible.
4. Create the feature branch from the intended integration base only after baseline ownership is clear.

### Event-driven long-running handoffs

For bounded coding-agent jobs, launch them in the background with the runtime's one-shot completion notification enabled, then end the active turn. Do not repeatedly poll or block waiting for completion; let the completion event re-enter the conversation and trigger review/finalization. Inspect logs or send input only when the user asks, an explicit intervention signal arrives, or the agent is known to require input.

A process handle proves only launch. A completion notification proves exit, not correctness: after it arrives, independently inspect the diff and commit, run fresh scoped tests, and verify push/deploy state.

When a requested model identifier fails, do not normalize or strip catalog/provider prefixes speculatively. Probe the CLI's configured/default model, read the exact identifier it reports, then retry once with that exact identifier and requested reasoning level.

If the user reports that the same CLI works manually, treat that as strong evidence of an invocation/environment mismatch before diagnosing credentials. Compare the automated and manual contexts without exposing secrets: `type -a`/resolved binary, effective top-level model and provider config, HOME/XDG paths, relevant environment-variable **names**, local router listener/catalog, and exact CLI flags. Preserve catalog prefixes such as `cx/`: with a local router they can select the credential pool, while overriding with an unqualified `gpt-*` ID can deterministically route to another provider and produce a misleading “no active credentials” response. Reproduce the working manual route before changing auth or asking the user to reauthenticate.

For implementation prompts include:

- repository/workdir and project instructions,
- approved plan/prototype paths,
- exact scope and non-goals,
- test-first requirement and verification commands,
- browser/viewport acceptance checks when UI is involved,
- deployment authorization and destination,
- task-only commit/push constraints,
- explicit protection for unrelated untracked files.

After completion, independently verify claimed side effects: inspect diffs, run tests/build, check deployment HTTP, and confirm commit/push state before reporting success.

### Keep the user-facing promise aligned with the delegated brief

Before replying after launch, compare the user-facing status sentence against the exact delegation prompt:

- Do not promise push, deployment, restart, public E2E, or credential availability when the delegated prompt excludes or does not authorize them.
- A request to "set up" an account may require deployment eventually, but the current phase can still be local-only; describe only the phase actually launched.
- Do not say an account is being created merely because the agent was asked to create it. Say the implementation task was launched, then confirm account creation only after reading back the datastore or successfully logging in through the deployed target.
- If the process is backgrounded, avoid future-tense commitments beyond the authorized boundary. A safe status is: `Codex is implementing and testing the local change; deployment has not been started.`

This guards against contradictory handoffs such as telling Codex "do not push or deploy" while telling the user deployment and public verification are underway.

## Delegating strict-TDD work + cheap progress monitoring

When handing a multi-phase, test-first build to an external coding CLI, seed the RED step yourself before launch: write the first failing test, run it, and watch it fail for the right reason. Then pass it with an explicit "a failing test already exists and has been observed failing" anchor in the prompt. This guarantees the subagent cannot silently skip the RED phase, and you own the proof that the anchor actually fails for the intended reason (delegation does not transfer the "watch it fail" obligation).

Make progress observable by contract, not by log-scraping: require one commit per approved phase with an exact, agreed subject line. While the job runs, poll `git log --oneline` + `git status --short` — each phase subject appearing in history is the real progress signal. The process log buffer is the wrong monitor for long jobs: it re-echoes the same stale diff hunks and buries the useful "now doing phase N" lines, so `process log` looks frozen even when work is advancing. (The poll-vs-event guidance above assumes you can end the turn and re-enter on completion; when the runtime returns the result in-turn with no re-entry, poll — but poll the git state signal, never the log buffer.)

After exit, close the loop with a preserve-file audit instead of trusting the "not staged" claim: confirm each protected untracked/dirty path appears in zero commit diffs across the whole range, and that the observed phase subject per commit matches the plan.

```bash
base=<base-sha>   # the commit the work built on
git log --oneline "$base"..HEAD                      # phase subjects = progress
git status --short                                  # dirty/untracked survivors
git log --name-only --format= "$base"..HEAD | grep -E '<preserve-path-pattern>' || echo clean
for c in $(git rev-list --reverse "$base"..HEAD); do git show --format='%s' -s "$c"; done
```

Seeding the anchor also pairs with ponytail: the handoff prompt stays lazy — a few lines of anchor + a terse scope list beats a full spec re-statement.

## Reviewing uncommitted work vs. committed refs

`codex exec review --uncommitted` rejects a positional `[PROMPT]` — it errors with
`the argument '--uncommitted' cannot be used with '[PROMPT]'` even though its own
usage line prints `--uncommitted [PROMPT]`. Do not keep re-trying the same flag with
argv, a heredoc, or stdin: that path will not accept a brief. Options:

- Review a **committed** ref normally: `codex exec review --base origin/main`, or
  feed `git diff base...HEAD` to a plain `codex exec` review prompt.
- For a **large uncommitted** diff, hand it to a Hermes subagent instead:
  `delegate_task(role="leaf", goal="Review the uncommitted diff … concrete findings
  with severity + file/line … do not modify files")`. The subagent's full summary is
  written to a cache file
  (`~/.hermes/profiles/<profile>/cache/delegation/subagent-summary-*.txt`) you can
  `read_file` when the inline summary is truncated. This yields ranked findings
  faster than fighting the `--uncommitted` input path.

**`--uncommitted` with no prompt does work** — the flag only conflicts with a
positional brief, not with other flags. This is the fast path for reviewing a
working tree:

```
codex exec review --uncommitted --dangerously-bypass-approvals-and-sandbox
```

Launch it `background=true, pty=true, notify_on_complete=true, timeout=900`; a real
diff takes 3–10 min. Progress with `process(action="wait", timeout=180)` in a loop
(clamped at 180s) and read the verdict from the tail of `process(action="log")`.

Run **both** reviewers on anything larger than a bug fix: Codex on the tree and a
`delegate_task` leaf on the diff. They miss different things, and a finding raised by
only one of them still needs checking against source.

Findings are **advisory, not ground truth**. A reviewer works from a diff snapshot
and its own reading of the tree, so it will re-report defects already fixed in a
later commit and occasionally assert things about code paths it never opened. Open
every cited `file:line` before writing a fix prompt and drop whatever no longer
reproduces — "fixing" correct code churns the diff and can introduce the bug the
reviewer imagined.

Batch all confirmed findings into **one** fix prompt with strict TDD rather than
serial one-fix runs, then re-run the reviewer against the new tree. Round 2 is where
the expensive defects appear. Defect classes to expect, plus the outbound-URL
guard-vs-reality check that stops new SSRF validation from breaking a deployment's
own `127.0.0.1` service URL: `code-change-verification` →
`references/delegated-review-fix-rounds.md`.

## Bounded review → fix → re-review loop

An independent reviewer will usually find real blockers that the implementer's own green build
missed. Treat that as the normal second phase, not a failure, and keep it bounded:

1. Feed findings back to the **same CLI with an explicit "fix ONLY these findings" brief** and the
   numbered list. Never re-open scope with a fresh feature prompt — it silently rewrites working code.
2. Keep the reviewer stateless each round: new subagent, same rubric, "do not modify files", and ask
   it to end with exactly `APPROVED` or `CHANGES REQUIRED` so the gate is unambiguous.
3. Expect **one new finding class per round** rather than convergence on round one. Typical second
   wave: accessibility-tree semantics, transient-state copy, capability/permission edges,
   test assertions that pass on invisible DOM. Budget ~3 rounds and stop escalating scope after that.
4. A reviewer that returns an infrastructure error (HTTP 500, empty response) is **not** a finding.
   Re-dispatch once with the same rubric; note in the user-facing message that it was a transport
   failure, not a code verdict.
5. Re-run the full suite after every fix round. Evidence from before a fix is stale even if the fix
   looks trivial.

### Review rounds on stateful/domain behavior: hand the reviewer invariants, not the diff

"Review the diff" converges at one finding per round for stateful, time-driven, or persistence-heavy
work, because each round re-reads code that was *just fixed* and catches the next behavioral edge
one at a time. This session needed **eight** rounds on one feature before approval (49 tests green
the whole time). Every finding was real, and every one was found only by asserting an *invariant*
against current source:

- no write before the entity existed (catch-up lower bound vs `createdAt`);
- all non-generated progress counts, not just one source (`manual` + `ai_confirmed`);
- a target already met/exceeded produces nothing (`unlimited` included);
- generated rows cannot be "undone" into immediate re-creation;
- blank configured values mean *default*, never *immediately due*;
- a multi-write edit is atomic and rolls back;
- child IDs survive an edit so history rows stay resolvable;
- every persisted selection is honored by *every* consumer (cards, chart, table).

So: before each round, write the invariant list into the review brief (`do not re-report fixed
items; verify each invariant against current source; add only concrete blockers; end APPROVED or
CHANGES REQUIRED`). Then keep the loop bounded by *findings accepted*, not rounds elapsed, and batch
each confirmed set into one `fix ONLY these` prompt. If a reviewer starts producing style nits or
speculative refactors, tighten the brief to "release blockers only" instead of chasing them.

When the user asks for progress mid-loop, report: files/diff stat, green gate numbers, the
blockers currently being fixed, and the queue of confirmed findings still coming. Do not claim
done, and do not promise commit/push/deploy you have not yet run.

### Serialize the fixer and the reviewer — never run them on the same tree

Do not launch a re-review while a fix prompt is still writing files. Two specific failures happen,
and both look like reviewer bugs when they are orchestration bugs:

- **Stale findings.** The reviewer reads a snapshot, then the fixer lands the fix. Its report
  re-describes defects that no longer exist. In one round the reviewer's first two findings were
  already repaired and only the third was live.
- **Green evidence that predates the edits.** A reviewer that runs the suite while another process
  edits `src/` reports `N/N passed` for a tree that no longer exists. A trustworthy reviewer will
  say so explicitly ("my green run predates changes at 15:52–15:54"), and that caveat must be read
  as *no verdict yet* — not as a pass with a footnote.

The sequence that holds:

1. Fixer exits. Confirm it by process status, not by a quiet log buffer.
2. Freeze the tree: `git status --short` and note the timestamps; no further writes.
3. Re-run the full gate on that frozen tree yourself — this run is the evidence.
4. Only then launch reviewer(s).
5. On any finding, open the cited `file:line` in the *current* file before writing a fix prompt.

Corollary for late-arriving reports: a review that lands after you have already shipped is not a
verdict on the shipped code. Triage each finding against current source — "already fixed" and
"real, fix and re-ship" are both normal outcomes, and both must be *stated* rather than quietly
resolved.

See `references/failure-path-verification.md` for proving the post-fix failure path on the deployed
app rather than trusting green tests.

## Post-approval release sequence

Once the gate says APPROVED, ship in this order and verify each step with its own evidence:

```bash
git add <explicit task paths>          # never `add -A` with protected untracked files present
git diff --cached --check
git commit -m "[verified] <summary>"
git push origin <branch>
npm run build                          # from a clean dist/
rsync -a --delete dist/ <webroot>/ && chmod -R u+rwX,go+rX <webroot>/
systemctl restart <service>; systemctl is-active <service>
curl -fsS http://127.0.0.1:<port>/api/health   # local, then public
```

Then prove the **public bundle is the new one**, not merely that the page returns 200: read the
hashed asset name out of the deployed `index.html`, fetch that exact JS file publicly, and grep it
for distinctive new-behaviour strings (a UI label, a CSS class, new copy). That single check
distinguishes "deployed" from "CDN or service worker is still serving the old chunk", and it is much
cheaper than a browser run. Use public E2E after this, not instead of it.

### Ship the codes, fix the harness separately

Public E2E often fails *after* a good deploy for reasons that are not the product change: the shared
dev database gained tenants, a hidden duplicate matched the text locator first, a kiosk role has no
nav chrome. Classify each failure as product vs harness before acting:

- product regression → roll forward with a fix, do not leave the site broken;
- harness/fixture drift → patch the E2E script as its own follow-up commit and re-run; never revert
  or un-deploy working product code to satisfy a stale assertion.

When a locator helper itself is the defect (`resolved to hidden` while a manual probe sees the text),
the fix belongs in the helper, not in the assertion call sites. Details and patterns:
`code-change-verification` → `references/public-e2e-route-and-selector-drift.md`.

## Pitfalls

- Announcing “delegated” immediately after receiving a process ID.
- Checking auth but not quota with the requested model.
- Passing a complex multiline prompt as a fragile quoted argument.
- Calling a provider/model unavailable based only on a transient setup error.
- Listing models that were not actually rendered or successfully probed.
