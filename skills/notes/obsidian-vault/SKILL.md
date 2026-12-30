---
name: obsidian-vault
description: "Add notes / food wishlist entries to the user's Obsidian vault (/home/ubuntu/obsidian) and keep the headless Obsidian Sync service running."
version: 1.0.0
author: Hermes Agent
license: MIT
metadata:
  hermes:
    tags: [obsidian, notes, vault, sync, food-profile]
---

# Obsidian vault

The user's second brain is `/home/ubuntu/obsidian` (vault **"Ali's Knowledge"**, ~5k notes, synced to phone/desktop via Obsidian Sync headless client). Write to it only when the user asks.

## When to use this skill

- "note down …", "add this to wishlist", "add to liked/disliked" → food profile workflow below
- "is it synced to my phone?", "make sync automatic" → headless sync section below
- General note requests → plain markdown file in the matching top-level folder (e.g. `Places/places/<city>/` for non-food places)

## Food profile workflow (most common)

Vault tree: `/home/ubuntu/obsidian/Places/Food/`

| Path | Role |
|---|---|
| `places/<city>/<slug>.md` | **source of truth** — one note per place |
| `foods/liked.md`, `disliked.md`, `wishlist.md`, `catalog.csv` | **generated** — never hand-edit |
| `migration/build_food_profile.py` | the generator |

Steps:
1. Search for an existing place note first (`search_files` for the place name) — reuse it instead of creating a duplicate.
2. Create/patch the place note using the frontmatter in `Templates/Place.md`; add bullets under `## Imported notes`:
   - liked: `- Putri salju ✅` (or `#favorite`)
   - disliked: `- Gyudon ❌ not good`
   - wishlist: a `### Wishlist` sub-heading, then plain bullets `- Salt bread — 15.000, cheap`
3. Rebuild and verify:
   ```bash
   cd /home/ubuntu/obsidian/Places/Food
   python3 migration/build_food_profile.py --self-test
   python3 migration/build_food_profile.py --root .
   grep -F '<food>' foods/wishlist.md
   ```
   `--root .` is required (only `--self-test` runs without it).

### Pitfalls (all hit for real)

- **Only `## Imported notes` is parsed.** Bullets under `## My experiences` are ignored. Put the marked bullets in `## Imported notes`.
- **Neutral verdicts are dropped.** "so-so", "not bad" classify as nothing — the item silently vanishes from the index. Use `❌` on wishlist-only/mild-negative items, or explicit words the classifier knows (`not good`, `hambar`, `aneh`, `too sweet`, …).
- **Food name stops at `(`, `,`, `:`.** `Salt bread (15.000, cheap)` produced `Salt bread (15.000, cheap`. Use an em dash: `Salt bread — 15.000, cheap` → index shows `Salt bread`.
- `#favorite` in the bullet survives into the raw note; liked index shows the raw line.
- Samarkand/Samarinda/etc.: pick the city folder that exists (`places/balikpapan/`, `places/samarinda/`, `places/international/`, `places/indonesia/`).
- Source links (Threads/Instagram shares) go in the `## My experiences` section, not as bullets in `## Imported notes`.
- Threads short share links: `browser_navigate` works for most; a 5xx just means skip the link and use the user's own description.

## Obsidian headless sync (`ob`)

- Binary: `~/.local/bin/ob` → `~/.local/lib/node_modules/obsidian-headless/cli.js` (node script, needs **Node ≥ 20**).
- Config: `~/.config/obsidian-headless/` (`auth_token`, `sync/<vaultId>/config.json` holds vaultId/vaultPath/host).
- One-shot: `ob sync --path /home/ubuntu/obsidian`; daemon: add `--continuous`.
- Inspect: `ob sync-status --path /home/ubuntu/obsidian` (does **not** take the sync lock).

### Continuous service (already installed)

`/home/ubuntu/.config/systemd/user/obsidian-sync.service`, enabled, logs to `~/.hermes/logs/obsidian-sync.log`.

```ini
[Service]
Environment=PATH=/home/ubuntu/.local/bin:/usr/local/bin:/usr/bin:/bin
ExecStart=/home/ubuntu/.local/bin/node /home/ubuntu/.local/lib/node_modules/obsidian-headless/cli.js sync --continuous --path /home/ubuntu/obsidian
WorkingDirectory=/home/ubuntu/obsidian
Restart=always
RestartSec=10
```

### Pitfalls

- **`ReferenceError: crypto is not defined`** → `ob`'s shebang picked **system node 18**. Don't call `ob` directly from systemd; call `~/.local/bin/node <cli.js>` explicitly (v22 on this host).
- **`Another sync instance is already running for this vault`** → a manual `ob sync --continuous` is still alive holding the lock. `ps -eo pid,cmd | grep cli.js`, kill it, then restart the unit.
- **First run after a long gap is slow** — downloads whole missing tree (thousands of notes) then uploads local ones; can take 20–40 min. Log lines: `Downloading…` / `Uploading file…` / `Upload complete…`, finishing with `Fully synced`. Don't declare success until `Fully synced` appears or your new files show `Upload complete`.
- User's local `ob` was already logged in and vault-linked; never re-run `ob login` / `sync-setup` unless asked.

## References

- `references/food-profile.md` — full parser rules (markers, classify_sentiment words, generated index shapes)
