# Review Integrity Under Concurrent Edits

For release-gate reviews of a dirty/uncommitted tree. The artifact you are reviewing may
change while you review it. If it does, every "confirmed fix" and every "defect" in your
verdict is potentially about a version that no longer exists.

## Symptom that means you already lost the plot

A deterministic probe returns **different answers on re-run**. Same fixture, same fake
clock, same code path — logs created in one run, none in the next.

Do **not** file this as "flaky logic" or "non-deterministic scheduling". A pure function
over an in-memory SQLite store is deterministic. The usual real cause: the source file
changed between runs, so `tsx`/vitest compiled two different modules.

In the session that produced this note, `server/domain/auto-log.ts` gained a
`date < createdAt` guard mid-review. Probes run before the edit showed 6 backfilled
phantom logs; probes after showed 0. Hand-replicating the loop body "disagreed with the
real function" — because the replica was written from the stale read.

## Protocol

1. **Snapshot before believing anything.** Checksum the files you will cite, copy the tree
   to `/tmp`, and review the copy. Run `scripts/review-snapshot.sh` (in this skill) or:
   ```bash
   md5sum server/domain/*.ts src/*.tsx tests/*.ts* | sort -k2
   rm -rf /tmp/ggsnap && mkdir -p /tmp/ggsnap && cp -r server src tests /tmp/ggsnap/
   ```
2. **Prove stability before concluding.** Re-checksum after a pause. If hashes move, the
   tree is live — wait for a stable window, then restart the review from the new snapshot.
3. **Check mtimes against your own green test run.** `ls -l --time-style=full-iso` every
   file you are about to praise. If `src/App.tsx` was written at 15:54 and your passing
   `vitest` run finished at 15:43, that evidence does **not** cover the current file.
4. **Say so in the verdict.** Report the gap explicitly: "green run predates edits to X, Y;
   re-run `npm test && typecheck && build` on the frozen tree." Silent stale evidence is
   the failure mode — grading a tree you did not test.
5. **Clean up probes.** Temp files in the repo (`probe*.tmp.ts`, `tests/probe-*.test.tsx`)
   land in `git status` and make the reviewer look like a contributor. Delete them; prefer
   `mktemp`-style names outside the repo, or `.tmp.ts` names you remove in the same command.

Look for a concurrent worker directly when hashes move:
```bash
ps aux | grep -E "codex|claude|tsx|vite" | grep -v grep
```
A sibling agent, a `tsx watch`, or a dev server writing files explains it.

## Executed probes beat reading for release verdicts

Reading a `catch` block and concluding "this is fine" is weak evidence. A ~30-line
temporary vitest file that asserts the *observable* outcome is strong evidence, and it
finds defects reading misses.

Two patterns this technique exposed, both release-blocking and both invisible to "tests
pass":

- **`await` outside the `try`.** An early-return branch (`action === 'move'`) sat above
  `try {`, so a rejected reparent produced **zero alert nodes and one unhandled promise
  rejection** while the dialog stayed open with no message. Probe: mock the callback to
  reject, assert `queryAllByRole('alert')` is `[]` and hook `process.on('unhandledRejection')`.
- **Delete-then-write.** A re-score handler looped `await api.delete(...)` over prior logs
  *before* `await api.post(...)`, with no rollback. A failed POST destroys the day's
  previous value. Probe for ordering: does any state-destroying call precede the call that
  can fail?

Probe shape that works:

```tsx
// @vitest-environment jsdom
const rejected = vi.fn().mockRejectedValue(new Error('Server says no'));
const unhandled = vi.fn();
process.on('unhandledRejection', unhandled);
render(<Dialog reparent={rejected} ... />);
fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
await waitFor(() => expect(rejected).toHaveBeenCalled());
console.log(screen.queryAllByRole('alert').length, unhandled.mock.calls.length);
// 0 alerts, 1 unhandled rejection => silent failure, report it
```

Then delete the probe file before writing the verdict.

## Reporting rule

Keep the verdict to defects you exercised or traced to an exact line. When concurrency
invalidated part of your evidence, name the gap as its own blocking item rather than
rounding it up to "APPROVED". A reviewer that reports "verified at 15:43 against files
written at 15:54" is more useful than one that hides the mismatch.

Output shape requested on release gates (follow it verbatim when asked):

- Confirm the **previously listed** fixes first, each with the evidence proving it — and do
  not re-report those as findings afterwards.
- Then list **only** release-blocking defects: data loss, wrong totals/idempotency/timezone,
  broken edit path, accessibility blockers, mobile/desktop overflow.
- No style nits, no speculative refactors.
- State what you could **not** verify (e.g. "no browser at 360px this pass") so the gap is
  visible rather than implied-passing.
- End with exactly `APPROVED` or `CHANGES REQUIRED`, nothing after it.
