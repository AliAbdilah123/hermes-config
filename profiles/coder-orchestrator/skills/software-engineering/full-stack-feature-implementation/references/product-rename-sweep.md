# Product rename sweep (BranchLog → GoalGuide, and any rebrand)

Rename requests are a scoped string sweep + deploy, not a refactor. Do not touch
package names, DB names, service units, subdomains, or file paths unless asked.

## 1. Scope two buckets before editing

Run one grep for every spelling variant (`OldName|oldname|old-name|old_name|Old Name`).

- **Rename (user-facing surface):** `index.html` `<title>` + meta description, app
  shell header, auth/empty-state copy, in-copy comments referring to the product
  (e.g. `styles.css` "Bridge tokens onto X's palette").
- **Preserve (historical / plumbing):** `designs/**` mockups, `docs/**` published
  review artifacts, older `CHANGELOG.md` entries, git history, `package.json#name`,
  systemd unit names, nginx server names, DB filenames, `data/`.

State the preserved bucket in the final reply ("left design mocks/old changelog as
records") instead of silently rewriting it or silently skipping it.

## 2. Apply as one assert-guarded batch

Not `sed` — a stale pattern must fail loudly rather than half-apply.

```python
edits = [(path, [(old, new), ...]), ...]
for path, subs in edits:
    s = open(path).read()
    for a, b in subs:
        assert a in s, (path, a)   # pattern drift fails here
        s = s.replace(a, b)
    open(path, 'w').write(s)
```

One file per tuple keeps the diff reviewable and makes a missing anchor obvious.

## 3. Verify — the served HTML is not proof

1. `npm run build` (includes typecheck) and `npm test`.
2. `sudo -n systemctl restart <service>` then
   `curl -s https://<host>/ | grep -o '<title>[^<]*</title>\|content="<NewName>[^"]*"'`.
3. Open the live host in the browser: SPA shell text (header brand, "New to X?" copy)
   is rendered client-side, so it never appears in the curl of the served HTML.
4. Add one `## Unreleased` changelog line, then a single commit
   (`chore: rename product from A to B`).

## Pitfalls

- Grepping only `src/` misses `index.html` title/meta and the styles comment; grepping
  everything floods you with design mockups. Bucket first.
- Renaming `package.json#name` or the systemd unit "for consistency" breaks the
  running service — the deploy target is plumbing, not branding.
- Landing-page copy can already say the new/old name in a hero line; check the
  pre-existing brand string, not only the strings you edited.
