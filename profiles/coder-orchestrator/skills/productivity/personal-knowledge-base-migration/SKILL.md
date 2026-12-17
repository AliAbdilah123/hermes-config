---
name: personal-knowledge-base-migration
description: Plan and execute conservative migrations of Notion/Markdown/CSV exports into portable personal knowledge bases, including canonical note models, provenance, attachments, deduplication, indexes, and validation.
version: 1.0.0
platforms: [linux, macos, windows]
metadata:
  hermes:
    tags: [knowledge-base, notion, markdown, obsidian, migration, personal-data]
    category: productivity
---

# Personal Knowledge Base Migration

Use when a user wants to turn exports, loose notes, wishlists, collections, journals, or recommendation lists into a durable Markdown/Obsidian-compatible directory.

## Core posture

Preserve first, normalize second. Personal notes are irreplaceable and often contain mixed schemas, contradictory opinions, attachments, duplicated pages, and implicit status encoded in tags. Never begin by rewriting source files in place.

Prefer the smallest durable system:

1. Plain Markdown as permanent data.
2. YAML only for fields that support filtering or stable identity.
3. Shallow folders plus metadata; avoid deep taxonomies.
4. Standard-library migration tooling before packages, databases, plugins, or custom apps.
5. Generated indexes committed as Markdown so the collection remains useful without tooling.

## Discovery and inventory

Inspect the export before proposing a schema:

- enumerate archive entries and file types;
- count database rows, Markdown pages, and attachments;
- inspect CSV headers and representative rows;
- read top-level/index pages and several detailed records;
- collect existing tags, statuses, dates, URLs, and relation hints;
- identify mixed entity types (restaurants, hotels, activities, people, projects, etc.);
- identify duplicate/variant candidates and ambiguous untitled records.

Report concrete evidence. Do not assume a folder named `Restaurants` contains only restaurants.

For ZIP files, Python's `zipfile` is a portable fallback for listing and reading entries without extraction. Preserve the original archive unchanged in the target's `archive/` directory.

## Model design

Choose the broadest honest canonical entity. If a collection mixes restaurants, cafés, hotels, beaches, and attractions, model a `place`, not a `restaurant`.

Keep orthogonal concepts separate:

- lifecycle/status: discovered, wishlist, visited, skip, closed;
- preference: favorite true/false;
- capabilities: work-friendly, delivery provider, accessibility;
- external recommendations;
- first-hand experiences;
- things to try;
- provenance and source links.

Do not mark every imported recommendation as wishlist. Default external discoveries to `discovered` unless the source explicitly expresses user intent.

## Recommended structure

```text
<collection>/
├── README.md
├── inbox.md
├── <entities>/
├── collections/
├── indexes/
├── attachments/<entity-slug>/
├── templates/
├── archive/<original-export>
└── migration/
    ├── manifest.csv
    ├── duplicate-candidates.md
    ├── import-report.md
    └── import_<source>.py
```

Keep geographic or categorical folders shallow. Add another level only when actual volume makes navigation materially better.

## Canonical notes

A canonical note should include:

- stable display name and aliases;
- type and useful geography/category;
- status and independent preference flags;
- exact or explicitly uncertain external links;
- dated first-hand experiences;
- separately attributed third-party recommendations;
- source references;
- attachment links.

Never rewrite third-party praise as the user's own experience. Never invent exact map pins, ratings, menu items, or visit dates.

See `references/place-and-food-notes.md` for a concrete place/food schema, dish-level preference convention, recommendation attributes, and migration mapping.

## Dish-level preference extraction

A place-level `favorite` property identifies a favorite **place**, not the foods the user likes. When menu preferences are encoded inside note bodies, derive a separate dish catalog rather than answering from place tags.

For this user's food notes, apply this convention:

- positive emoji/wording such as `✅`, `👍`, hearts, `😍`, `🤤`, `enak`, or `favorite` means **liked**;
- negative emoji/wording such as `❌`, `👎`, `🤮`, `hambar`, `aneh`, or an explicit negative phrase means **disliked**;
- unmarked bullets under a `Wishlist` or `Want to try` heading mean **wishlist**;
- explicit like/dislike markers override the surrounding Wishlist section;
- unmarked ordinary menu bullets outside Wishlist remain unclassified;
- preserve food name, raw annotation, source place, and source-note link.

Marker precedence matters. `Pasta ✅ not bad` is liked because the explicit positive marker wins; do not let the substring `bad` flip it. Conversely, phrases such as `not really good` require phrase-aware negative matching. Filter non-food praise such as “good pool,” “good place,” room, furniture, and hotel comments before generating a dish catalog.

For recommendation-ready data, classify each extracted dish conservatively with closed vocabularies:

- taste: `savory | sweet | mixed | neutral | unknown`;
- course: `main | snack | dessert | drink | condiment | unknown`;
- drink type: `coffee | tea | fresh | mocktail | chocolate | dairy | other | not-a-drink | unknown`;
- spice: `spicy | not-spicy | adjustable | unknown`;
- form: `soupy | dry | saucy | drink | unknown`;
- temperature: `hot | cold | either | unknown`;
- protein: `beef | chicken | seafood | plant | mixed | none | unknown`;
- confidence: `high | medium | low`.

Use `unknown` rather than world-knowledge guesses when the note provides no evidence. In particular, absence of a spicy cue does not mean not-spicy. Treat sauce-bearing protein dishes (for example, `cumi saus Padang`) as main courses, not condiments merely because their names contain `saus`.

Generate separate liked/disliked/wishlist indexes and a machine-readable CSV while leaving canonical place notes as the source of truth. Verify representative edge cases after generation, not only counts.

## Personal food recommendations

When using the vault to answer “what should I eat?” or similar questions for this user:

1. Use the user's Obsidian food/place notes as the recommendation corpus unless they explicitly request outside suggestions.
2. Filter by explicit dish sentiment first; a favorite place does not prove that every dish is liked.
3. Rank candidates by practical context before taste alone: current location, home location, travel direction, time window, fasting/exercise needs, and requested dine-in versus delivery.
4. Prefer places near the user's current location or home unless they specify another area. Resolve saved map links or coordinates rather than guessing from a district label.
5. For delivery recommendations, require affirmative evidence that the place supports the requested provider (for example, a `GoFood` property/link or a live availability check). Do not infer delivery availability from being a restaurant.
6. If proximity or delivery cannot be verified, state that limitation and offer only a conditional candidate—not a confident recommendation.

See `references/contextual-food-recommendations.md` for the ranking checklist and correction-derived pitfalls.

## Source authority and reconciliation

Exports often duplicate the same database in several forms. Select authority per concern rather than one universal source:

- CSV/database export: structured properties and row inventory;
- Markdown page: body text and embedded links;
- attachment tree: binary assets;
- original archive: immutable recovery source.

Match records using source IDs when present. Titles and filenames alone are insufficient because names change and branches collide.

When importing a newer curated list that overlaps an older exported note:

1. retain the original note as provenance;
2. reconcile against canonical entity notes;
3. preserve existing user state;
4. add external impressions to Recommendations;
5. add dishes/actions to Want to try;
6. document count differences and hidden/unavailable source content.

## Deduplication rules

Generate duplicate candidates from normalized names plus location and source IDs.

Auto-merge only when identity is certain and content is non-conflicting. Otherwise create a review ledger containing:

- candidate files/source IDs;
- proposed canonical name;
- reasons for/against merging;
- conflicting fields;
- combined attachments and dates;
- pending user decision.

When merging, union tags and aliases, preserve chronology, retain negative opinions, and record every source disposition. Deletion without a manifest trail is forbidden.

## Importer implementation details

- Prefer `zipfile.ZipInfo` identity/path and source IDs for matching; title containment is only a reviewable fallback.
- Count directories separately from files, but include both in a complete ZIP manifest.
- When multiple CSV exports exist, choose one authority explicitly (often `_all.csv`) and mark the others `archived-supplemental`.
- Normalize timestamps that include times (for example, `November 17, 2026 11:08 AM`) to ISO dates without silently retaining mixed date formats.
- Preserve booleans as booleans in YAML (`gofood: true`), not URLs or empty strings. Keep provider URLs in Links.
- If an attachment has no recoverable page link, copy it under `attachments/unassigned/` with collision-safe naming and flag it for review.
- A generated `needs-review` tag should not imply the user chose the place as a wishlist item.
- Test idempotency by running the importer twice and comparing a representative output byte-for-byte.

## Migration plan

A complete plan should cover:

1. immutable archive and checksums;
2. source manifest;
3. parser and record matching;
4. field mapping;
5. conservative type inference;
6. duplicate candidate generation;
7. attachment copying;
8. collection reconciliation;
9. index generation;
10. validation and import report;
11. an explicit implementation gate when the user requested planning first.

If the user supplied real export data, base the plan on inspected counts, headers, tags, duplicates, and representative content—not a generic hypothetical structure.

## Execution workflow

When the user approves migration into an existing Obsidian vault:

1. Recover the known vault path from conversation history before asking again, then verify the directory actually contains `.obsidian`.
2. Inventory the destination namespace and templates before writing. Put generated content under one owned subtree; never rebuild the whole `Places/`, `Notes/`, or vault root.
3. Build the importer in an isolated temporary Git repository. Run a self-test there before granting it access to the real vault.
4. Make reruns idempotent: rebuild only the generated subtree, retain/compare the immutable archive, and preserve unrelated notes as sentinels.
5. Run once against the real export and treat validation failure as a stop signal. Read the generated report, fix the importer, and rerun—never summarize a partially valid migration as complete.
6. Copy the final tested importer into the migration directory only after the successful run.

For ZIP classification, enumerate all source classes before deriving attachment counts. In particular, exclude **all** CSV exports (not only the selected authoritative CSV) and all Markdown pages from the media set. A supplemental CSV belongs in the manifest/archive, not in attachment counts.

Source-name matching must tolerate harmless spelling/tokenization variants such as `ringroad` versus `ring road`, punctuation, and Unicode apostrophes. Keep the original source text verbatim in the collection note and put normalized annotations in a clearly separated section.

## Validation

Require reconciliation totals, not merely successful script exit:

- every structured row is imported, merged with a reason, or unresolved;
- every ZIP entry, including directory entries and supplemental exports, has a manifest disposition;
- every page and attachment appears in the manifest;
- attachment binaries are either copied into browsable vault storage or explicitly listed as archive-only/unassigned—being present only inside the source ZIP is not equivalent to a browsable migration;
- YAML parses and internal links resolve;
- source IDs are unique or intentionally merged;
- status fields do not contradict each other;
- private notes were not published;
- original archive checksum matches the supplied source;
- pre-existing notes outside the generated subtree still exist after migration;
- curated collection counts (for example, 44 recommendations) are checked independently from source-page counts;
- representative records across entity types, statuses, duplicates, attachments, and collections are manually spot-checked;
- `import-report.md` records imported, merged, unresolved, copied, archive-only/unassigned, and broken-link counts.

After a structural validation pass, inspect at least one generated canonical note and the full source collection header. This catches semantic defects that count-based checks miss, such as missing source prose, blank menus, or third-party recommendations placed under personal experience.

## Privacy

Personal knowledge bases are private by default. A published migration plan must not include private note bodies, attachment contents, or sensitive URLs. Publish only aggregate evidence and sanitized examples unless the user explicitly requests otherwise.

## Pitfalls

- Treating folder names as a reliable schema.
- Making all recommendations wishlist items.
- Mixing outside opinions with first-hand experience.
- Automatically merging similar names across branches or cities.
- Dropping negative or older notes during merges.
- Publishing the migrated vault because the plan itself was published.
- Adding an app/database/plugin when Markdown and one script suffice.
- Producing a generic plan without inspecting the supplied export.
