# Food profile parser rules

From `Places/Food/migration/build_food_profile.py` (conservative by design).

## Inputs

- Only bullets under `## Imported notes` in each `places/**/*.md` note.
- `### Wishlist` / `#### Want to try` (or a plain `Wishlist:` line) switches following bullets into wishlist sentiment until a heading of equal/higher level.
- Place name = the `# H1` of the note; the index link is `[[places/<city>/<slug>|<H1>]]`.

## Sentiment

1. `❌ 👎 🤮` → disliked, high confidence
2. `✅ 👍 ❤ ♥ 😍 🤤` → liked, high confidence
3. negative words (`hambar`, `aneh`, `amis`, `eneg`, `gosong`, `asem banget`, `mambu`, `too sweet`, `too hard`, `not good`, `not really good`, `dislike`, …) → disliked, medium
4. positive words (`enak`, `lezat`, `mantap`, `suka`, `favorite`, `good`, `great`, `recommended`, `love`, `best`, `yummy`, `nagih`, …) → liked, medium
5. inside wishlist section → wishlist, medium
6. otherwise → **dropped** (`so-so`, `lumayan`, `not bad` fall here; `lumayan` only survives when paired with `hambar`)

Metadata lines (URLs, `address:`, `jam buka:`, etc.) and non-food comments (`good place`, `room`, `hotel`, …) are filtered out.

## Food-name extraction (`food_name`)

- Truncates at the first emoji marker.
- Strips trailing positive/negative words.
- Strips ` -- …`, ` — …`, `: …`.
- Stops at the first `(` or `,` — so avoid parentheses in the food name; put price/qualifiers after an em dash.

## Generated outputs (do not hand-edit)

- `foods/liked.md`, `foods/disliked.md`, `foods/wishlist.md` — markdown tables `| Food | Place | Note |`
- `foods/catalog.csv` — columns: food, normalized_food, sentiment, place, place_note, raw_note, taste, course, drink_type, spice, form, temperature, protein, confidence
- `indexes/wishlist.md`, `indexes/favorites.md`, `indexes/visited.md`, `indexes/needs-review.md`, `inbox.md` — place-level lists (status/favorite frontmatter)

## Rebuild

```bash
cd /home/ubuntu/obsidian/Places/Food
python3 migration/build_food_profile.py --self-test   # isolated fixtures
python3 migration/build_food_profile.py --root .      # writes foods/
```

## Note frontmatter (from `Templates/Place.md`)

```yaml
name: ""
aliases: []
type: "place"
city: ""
area: ""
status: "discovered"   # discovered | wishlist | visited
favorite: false
work_friendly: false
gofood: false
maps: ""
created: ""
last_visited: ""
tags: []
```
