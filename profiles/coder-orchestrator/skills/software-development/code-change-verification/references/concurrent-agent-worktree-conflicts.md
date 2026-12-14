# Concurrent agents in one checkout

Use when working in a long-lived checkout that another agent session (a parallel Discord
session, a cron job, a delegated subagent) may be using at the same time. The checkout is
shared mutable state; a clean `git status` at T0 says nothing about T+5 minutes.

## The failure this prevents

After committing my own work, `git status` showed two *modified* files I had not touched,
timestamped minutes after my commit — plus a service restart I never issued. Committing
them would have shipped another session's half-finished CSS fix under my commit message.
Switching branches would have failed (`checkout` aborts on conflicting local
modifications) or, worse, carried their work across the branch boundary.

## Detect before you stage or switch

Run these when `git status` shows changes you did not make, or whenever the timing is
suspicious (edits appearing between two of your own commands):

```sh
stat -c '%y %n' <suspicious files>      # mtime vs your last commit time
git log -1 --format='%ci %h %s'         # commit time to compare against
date -u                                 # now
ps -eo pid,lstart,cmd --sort=start_time | tail -30    # who started recently
for p in /proc/[0-9]*; do c=$(readlink "$p/cwd" 2>/dev/null); \
  case "$c" in <repo>*) echo "$p $(tr '\0' ' ' < $p/cmdline | cut -c1-90)";; esac; done
```

If a `node ... src/server.js` or service process is running *from the repo*, that is not
by itself proof an agent is editing — but combined with fresh mtimes it is a strong hint.

Confirm intent in the session log rather than guessing:

```
session_search(query="<distinctive string from the diff>", sort="newest")
session_search(session_id="<id found above>")   # read what it is doing
```

A distinctive CSS selector, a new filename, or a cache-bust token (`?v=20261213h`) is
usually enough to land on the exact session. Read its opening user message and its last
messages to learn what it is mid-way through.

## Rules

- **Never commit an edit you cannot attribute to yourself.** Staging it attributes
  another agent's work to your commit and may ship something unverified.
- **Never `git checkout` or `git stash` over it.** You will strand or destroy work in a
  session you cannot see.
- **Commit only your own paths, explicitly by name.** Leave the foreign modifications
  alone; `git status` should still show them after your commit.
- **Before any branch switch, wait for the tree to be clean.** Poll with a bounded,
  honest timeout and report what you found:

  ```sh
  for i in $(seq 1 24); do
    [ -z "$(git status --porcelain=v1 internal/ | head -3)" ] && { echo CLEAN; exit 0; }
    sleep 10
  done
  echo "STILL DIRTY after 240s"; git status --porcelain=v1 internal/ | head
  ```

  A foreign session typically lands its commit within a few minutes. If it does not,
  stop and tell the user which session holds the tree rather than force-switching.
- **Re-run the gates after their commit lands.** Your merge base moved; fetch, re-run
  tests/vet/build on the integrated tree, then verify the merged result — do not assume
  your earlier green run still describes the commit you are about to push.
- **Expect the deployed surface to shift under you.** A parallel session may rebuild and
  restart the same service. Verify the *running binary/branch* after your final deploy
  instead of trusting an earlier `systemctl is-active`.

## Reporting

Tell the user plainly that another session was editing the same checkout, name it, and
say what you did about it (waited, or committed around it). This is material: it changes
what "done" means and explains why a file changed that they did not ask about.
