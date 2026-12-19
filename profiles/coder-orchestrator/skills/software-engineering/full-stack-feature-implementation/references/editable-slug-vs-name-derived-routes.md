# Editable slugs whose route also resolves names

Use this when adding a user-editable URL segment (tenant handle, program slug,
vanity path) to a resource that is currently reachable by ID *and* by a slug
derived from its name at request time.

## The trap

A resolver like this already exists and nobody edited it:

```go
func (a *App) resolveProgramID(ref string) string {
    // 1. exact id
    // 2. stored slug column
    // 3. ORDER BY name, compare slugify(name) == ref   <-- name-derived fallback
}
```

So a plain uniqueness check on the `slug` column is not sufficient. If the new
slug equals `slugify()` of *another* record's name, two rows now claim the same
URL and whichever branch wins silently serves the wrong record. Renaming that
other record later makes the collision appear without anyone editing a slug.

## Fix shape

One helper, both conflicts, distinct error codes so the UI can explain each:

```go
func (a *App) programSlugConflict(pid, slug string) (string, error) {
    // stored slug taken by another row -> "slug_taken"
    // slug == slugify(other.name) for another row -> "slug_conflicts_with_program_name"
}
```

Return `(reason, err)` and map `err` to a 500 — do not fold DB failure into
"conflict", or a broken query reads as a duplicate-address message.

Validate format before the conflict check, using the *same* function the
derivation uses (`len > 80 || slugify(s) != s` → `invalid_slug`), so anything
the frontend derives is guaranteed acceptable.

## Decisions worth stating explicitly

- **Empty input means "keep current"**, not "clear". A record reachable at
  `/programs/{slug}` with a null slug falls back to ID/name resolution and the
  link the admin already shared starts behaving differently. Treat omission as
  no-op; only a non-empty value changes the slug.
- **No DB-level unique index** if the schema is a create-if-missing script —
  enforcement moves to the handler. Say so as a known ceiling; adding the index
  is the upgrade when migrations exist.
- **Editing only, not creation**, unless the create flow already collects it.
  Keeps the diff to the settings surface and avoids a second validation path.

## Tests to write

1. Valid slug is accepted, then the record resolves by it.
2. Re-saving the record's own slug is allowed (idempotent save).
3. Malformed slug → `invalid_slug`.
4. Duplicate stored slug → `slug_taken`.
5. Slug equal to another record's name-derived slug → the name-conflict code.
6. Empty/missing slug leaves the stored slug unchanged.

Test 5 needs a fixture whose name-derived slug is stable; set the other record's
stored slug to something else so the failure can only come from the name branch.
