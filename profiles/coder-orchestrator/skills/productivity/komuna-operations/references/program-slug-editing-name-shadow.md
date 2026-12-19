# Admin-editable program slug (`/programs/{slug}`)

Use when letting an admin set a program's public address, or when debugging a slug that
"already exists" / a stored slug that no longer resolves.

## Shape of the feature

- `PATCH /programs/:programId` already re-reads and returns the full program, so adding
  `maybe-set slug` to `programSettingsInput` in `api/v1/program_settings.go` is enough. Use
  `*string` so an omitted field means "keep the stored slug" and `""` can be normalized to the
  same no-op — a plain `string` cannot distinguish "not sent" from "cleared".
- The update is one statement: `SET ... slug=COALESCE(?,slug)`. No extra query on the happy path.
- Slugs already resolve server-side: `resolveProgramID` matches `id`, `slug`, **and
  `slugify(name)`**, and every `/programs/{ref}/...` subtree goes through it. So the URL feature
  needs no new route — only the write path and validation.
- UI: `ProgramSettingsPage.tsx` already shows `Slug` in read-only context; replace that row with a
  real input plus `<small>/programs/{slug}</small>` hint, include it in the `dirty` comparison, and
  map the API error codes to human copy. Remember to drop the now-duplicate read-only row.

## The non-obvious correctness bit

Plain uniqueness (`SELECT COUNT(*) FROM programs WHERE slug=? AND id<>?`) is **not** sufficient.
Because `resolveProgramID` iterates all programs and compares against `slugify(name)` too, a
program can claim another program's *name-derived* slug and shadow its route (the first match in
iteration order wins). Guard both cases:

```go
func (a *App) programSlugConflict(pid, slug string) (string, error) {
    // 1. stored-slug collision -> "slug_taken"
    // 2. for every other program: slugify(name) == slug -> "slug_conflicts_with_program_name"
}
```

Return `(reason, error)` so a DB failure is a 500, not a silent pass. Expose the two codes
separately (409 each) so the UI can explain the difference.

Validation: reject anything where `slugify(input) != strings.ToLower(strings.TrimSpace(input))`,
plus `len > 80`. Reusing the existing `slugify` avoids a second slug alphabet.

## Tests worth keeping (`api/v1/program_slug_test.go`)

1. set slug -> PATCH 200 -> `GET /programs/{slug}` returns the program with that canonical slug.
2. save again **without** `slug` -> stored slug unchanged (proves pointer semantics + COALESCE).
3. invalid slug -> 400 `invalid_slug`; duplicate -> 409 `slug_taken`; own slug -> 200.
4. name-shadow: `UPDATE programs SET slug=NULL WHERE id='prog-yoga'` first, otherwise the
   stored-slug check fires and the test never exercises the name-derived guard.

## Preview parity trap

The admin Settings tab is behind the `advanced_program_settings` feature flag, and **every**
feature in `platform_features` defaults to disabled, including in a freshly copied preview DB.
Navigating to `/dashboard/programs/{slug}/settings` silently renders the Management page instead
of 404ing, which reads as "my route/component is missing". Before debugging the UI, check:

```
SELECT key,enabled FROM platform_features WHERE key='advanced_program_settings';
UPDATE platform_features SET enabled=1 WHERE key='advanced_program_settings';
```
