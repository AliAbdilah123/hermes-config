# Place and food notes: reference model

Use this reference when a mixed personal collection contains restaurants, cafés, food stalls, hotels, attractions, wishlists, and visit memories.

## Directory shape

```text
places-notes/
├── README.md
├── inbox.md
├── places/
│   ├── <high-volume-city>/
│   ├── domestic/
│   └── international/
├── collections/
├── indexes/
│   ├── wishlist.md
│   ├── favorites.md
│   ├── visited.md
│   ├── work-friendly.md
│   └── needs-review.md
├── attachments/<place-slug>/
├── templates/place.md
├── archive/
└── migration/
```

## Canonical place template

```markdown
---
name: Sushi Masa Kini
aliases: [Sushimasaakini, Sushi Masakii Ni]
type: restaurant
city: Balikpapan
area: Ring Road
status: discovered
favorite: false
work_friendly: null
delivery: []
maps: https://www.google.com/maps/search/?api=1&query=...
created: 2026-12-17
last_visited: null
tags: [japanese, sushi]
source_ids: []
---

# Sushi Masa Kini

## Snapshot
Short reason to remember this place.

## Want to try
- [ ] Sushi — no particular roll was mentioned

## Recommendations
- Threads commenters: frequently recommended, “enak,” and under-reviewed.

## My experiences

### YYYY-MM-DD
- Ordered:
- Food:
- Service:
- Atmosphere:
- Value:
- Would return: yes / maybe / no
- Rating: /5

## Links
- [Google Maps](...)

## Sources
- [Source collection](...)
```

## Status semantics

- `discovered`: externally recommended or captured, with no stated personal intent.
- `wishlist`: user explicitly wants to visit or try it.
- `visited`: at least one first-hand experience exists.
- `skip`: intentionally not interested or would not return; preserve explanation.
- `closed`: known no longer operating.

`favorite` is independent of status. Do not encode favorite by replacing `visited`.

## Common Notion tag mapping

| Source tag/property | Canonical mapping |
|---|---|
| Wishlist | `status: wishlist` |
| Favorite | `favorite: true` |
| WFC | `work_friendly: true` |
| GoFood | add `gofood` to `delivery` |
| Restaurants | `type: restaurant` only if content agrees |
| Hotel | `type: hotel` |
| City/location tag | `city`, `area`, or geography tag |
| Opinion | preserve as first-hand only when the source indicates personal experience |
| Created At | `created` |
| URL | preserve under Links or Sources according to meaning |

If an old record has both opinion text and no clear visit evidence, preserve the text and flag it for review instead of asserting it is first-hand.

## Collection notes

A source collection should preserve provenance and link to canonical notes:

```markdown
# Ring Road recommendations from Threads

Source: <thread URL>
Captured: YYYY-MM-DD
Coverage: visible comments without login; additional replies may be hidden.

- [ ] [[Sushi Masa Kini]] — “enak,” under-reviewed; try sushi
- [ ] [[Nasi Goreng Barokah 354]] — one commenter reportedly buys it weekly
```

Keep uncertain stalls as canonical notes only when the description is specific enough to identify later. Mark map URLs as searches when no exact pin was verified.

## Dish catalog shape

Keep dish preferences in a generated sibling collection so place and food semantics do not blur:

```text
foods/
├── catalog.csv
├── liked.md
├── disliked.md
├── wishlist.md
└── README.md
```

Minimum CSV fields:

```text
food, normalized_food, sentiment, place, place_note, raw_note,
taste, course, drink_type, spice, form, temperature, protein, confidence
```

Deduplicate only exact normalized food + place + sentiment tuples. Keep the same dish from different places because recommendation quality is often place-specific. Also retain conflicting experiences rather than collapsing them into one global verdict.

## Extraction and classification checks

Before treating the catalog as recommendation-ready, verify:

- positive, negative, and wishlist counts are plausible against a direct note-body scan;
- marker precedence works for mixed wording (`✅ not bad`);
- negative phrases work without naive substring errors (`not really good`);
- non-food comments do not appear as foods;
- drinks distinguish coffee, tea, fresh juice, mocktails, chocolate, and dairy;
- ramen/soto/sop are main + soupy where explicit names support it;
- sauce-bearing proteins remain main dishes;
- spice stays unknown unless the food name/note provides evidence;
- source place links resolve;
- representative liked, disliked, and wishlist rows preserve raw annotations.

## Duplicate review examples

Likely candidates include:

- punctuation/case variants;
- restaurant name vs signature dish plus restaurant name;
- branch omitted vs branch present;
- spelling corrections;
- the same chain recorded after separate visits;
- duplicate Notion records with different opinions or attachments.

Do not merge same-chain branches unless location evidence agrees. When identity is certain, preserve all experience dates and source IDs in one note.
