# Discord: why a new thread starts blank, and the three real levers

Session key is the whole story. Hermes builds one key per conversation in
`gateway/session.py::build_session_key()`:

```
agent:main:discord:thread:<thread_id>          # each thread = its own session
agent:main:discord:group:<channel_id>          # un-threaded channel = one shared session
agent:main:discord:dm:<chat_id>[:<thread_id>]
```

A new thread therefore *is* a new session — blank context is by design, not a
bug, and no config makes a fresh thread inherit the parent channel's transcript.
The only carry-over is the thread's own scrollback, and Discord's
`channel.history()` on a `discord.Thread` never returns parent-channel messages.

## The three levers (cheapest first)

1. **Reply instead of starting a thread.** A reply sets `message.reference`,
   which the adapter turns into `reply_target` and backfills the surrounding
   channel window into the prompt (`adapters _fetch_channel_context(...,
   reply_target=...)`). Replies also bypass auto-threading, so they stay in the
   existing session. Needs `discord.history_backfill: true` (default).

2. **Stop auto-threading that channel** so every mention lands in one session:
   ```yaml
   discord:
     no_thread_channels: ['<channel_id>']   # keeps require_mention, replies in-channel
     # or: free_response_channels: ['<channel_id>']  # no mention needed AND no thread
   ```
   Config is read at gateway start → restart required. `no_thread_channels` is
   validated against `channel_keys`, which include the `parent:thread` form, so
   use the parent channel id.

3. **Mid-run steering** (different problem, often confused with the above):
   ```yaml
   display:
     busy_input_mode: steer    # interrupt | queue | steer
   ```
   `steer` calls `running_agent.steer(text)` — the text is appended to the last
   tool result of the *in-flight* run instead of queuing a next turn. Falls back
   to `queue` if no agent is running.

Cross-thread inheritance (thread B seeing thread A's transcript) has no built-in
knob; the only bridge is pasting a thread link plus an explicit "continue from
that thread" instruction.

## Code map (installed source: `~/.hermes/hermes-agent`)

| What | Where |
|---|---|
| session key rules | `gateway/session.py::build_session_key` |
| auto-thread creation | `plugins/platforms/discord/adapter.py` ~`_auto_create_thread`, gated by `auto_thread` + `no_thread_channels` + `free_response_channels` |
| context backfill | same file, `_fetch_channel_context` (stops at bot's own last message; `DISCORD_HISTORY_BACKFILL[_LIMIT]`) |
| steer path | `gateway/run.py` ~5814 (`effective_mode == "steer"`), `run_agent.py::AIAgent.steer` |
| docs | `website/docs/user-guide/messaging/discord.md` (`discord.history_backfill*`, `auto_thread`, `no_thread_channels`) |

## Gotchas

- Platform config is a **top-level** key in `config.yaml` (`discord:`, `telegram:`,
  `slack:` …). Reading `config["gateway"]["platforms"]["discord"]` returns `{}`
  and makes it look unconfigured.
- `require_mention` vs `free_response_channels` decide *whether* a message
  triggers a turn; `auto_thread` decides *where* that turn's session lives. Check
  both before proposing a change — flipping `free_response_channels` also
  disables threading and mention gating at once.
- Env overrides (`DISCORD_AUTO_THREAD`, `DISCORD_NO_THREAD_CHANNELS`,
  `DISCORD_HISTORY_BACKFILL*`) win over `config.yaml` when already set; the
  adapter seeds them from config only if `os.getenv` is empty.
