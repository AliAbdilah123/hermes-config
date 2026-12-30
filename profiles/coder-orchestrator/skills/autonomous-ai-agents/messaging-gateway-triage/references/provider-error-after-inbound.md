# Case note: bot replies "model provider failed after retries"

Symptom shape: user messages a Discord DM with the Hermes bot; every attempt gets back
the identical card

> ⚠️ The model provider failed after retries. I kept raw provider details out of
> chat; check gateway logs for diagnostics.

Repeated for the original message and for "Try again". Nothing about routing is
broken; the user assumes the bot is down.

## What the logs actually said (gateway.log)

Healthy up to and including delivery:

```
08:58:59 INFO gateway.run: inbound message: platform=discord user=... msg='...'
08:59:58 INFO gateway.run: response ready: ... time=58.8s api_calls=1 response=343 chars
08:59:58 INFO gateway.platforms.base: [Discord] Sending response (120 chars) to <chat>
```

Three inbound/response-ready pairs, ~57s each — that 57s is
`api_max_retries` (3) × exponential backoff, not thinking time.

## Where the real cause lived (errors.log)

```
agent.conversation_loop: API call failed (attempt 1/3)
  error_type=InternalServerError provider=custom
  base_url=http://127.0.0.1:20128/v1 model=hermes-general
  summary=HTTP 503: [502]: wreq-js unavailable (wreq-js is missing and the
  on-demand install failed (npm error ...) — install it manually:
  cd "/home/ubuntu/.9router/runtime" && npm install wreq-js@^3.3.0)
```

`gateway.log` never says `wreq-js`. Only `errors.log` carries the upstream body.

## Layer 1 — the router's optional dep was genuinely missing

The router (9router, localhost:20128) proxies to free tiers and needs `wreq-js`.
Its on-demand installer was failing:

```
npm error ENOTEMPTY: directory not empty, rename
  '/home/ubuntu/.9router/runtime/node_modules/debug'
  -> '.../.debug-33uHJtV8'
```

Leftover `.debug-33uHJtV8`-style staging dirs from a months-old aborted install
made npm's rename step fail forever. Fix: remove the stale `node_modules/.*-*`
staging dirs in the runtime dir, then reinstall the dep. Verified with
`node -e "require('wreq-js')"`.

That alone did **not** fix the reply.

## Layer 2 — the combo's upstreams were mostly dead

`hermes-general` is a *combo* (a router-side alias over an ordered model list).
Each member tested separately via `POST /v1/chat/completions`:

| member | result |
|---|---|
| `cx/gpt-5.6-terra` | 400 `gpt-5.4 model is not supported when using Codex with a ChatGPT account` |
| `ag/gemini-3.8-flash-medium` | 404 `Requested entity was not found` |
| `ocg/deepseek-flash` | 401 `api_key_expired` |
| `ocg/glm-5.3` | 401 `api_key_expired` |
| `oc/deepseek-v4-flash-free` | 400 `Model is unavailable` |

A *different* combo, `general`, answered on the first try. So: infra fine,
account fine, that one alias rotted. The generic chat error named the alias,
never a member — which is why the model list has to be enumerated by hand.

Also note the *named* combos rot independently of the provider connections:
`hermes-content` died with `No active credentials for provider:
openai-compatible-chat-<uuid>` because its provider row had `isActive=0`.

## A false negative worth knowing

Probing a reasoning model with `"max_tokens": 8` returned
`finish_reason: "length"` with **empty** `content` — the whole budget went to
`reasoning_content`. That is not "model down"; raise `max_tokens`. Only judge a
candidate dead on an explicit upstream error string (`api_key_expired`,
`Model is unavailable`, `404`, `not supported ... account`).

## The fix

`~/.hermes/config.yaml` → `model.default: general`, then restart the
default-profile gateway. Verified through the exact gateway path (same
base_url/key/model, **plus a tool-call round**) before declaring victory — a
plain "say ok" only proves text completion.

## Adjacent damage worth sweeping

- Same outage killed the 02:00 `hermes backup to github` cron (`last_error`
  still held the `wreq-js` 503 days later — the only surviving record).
- The 09:00 `Daily Hermes Git Update` cron had been 404ing every morning:
  `deliver: "discord:<parent_channel>"` with `origin.thread_id` set to a thread
  that no longer existed → `404 Unknown Channel`, logged daily and ignored.
- Both were only visible by reading `cron/jobs.json` `last_error` / `origin` /
  `deliver`, not from the user's complaint.

## Verification that convinced the user

`hermes send --to discord:<chat_id> "…" --json` → real `message_id` from the
actual bot. No agent turn, no pipe dream.
