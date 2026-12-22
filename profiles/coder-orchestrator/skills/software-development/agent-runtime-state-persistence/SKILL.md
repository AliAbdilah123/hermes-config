---
name: agent-runtime-state-persistence
description: Decide and verify how an embedded agent runtime's state is stored, separated from application state, before promising database-backed scalability.
version: 1.0.0
author: Hermes Agent
license: MIT
platforms: [linux, macos]
metadata:
  hermes:
    tags: [agent-runtime, persistence, postgres, scalability, sdk-probe, sessions]
    related_skills: [feature-approval-gated-ai-jobs, feature-provider-backed-ai-workflows, api-contract-evolution-planning]
---
# Agent Runtime State Persistence

Use when an app embeds an agent runtime (OpenWorker, an agent SDK, an agent CLI wrapped as a child process) and someone asks to replace the local state directory with a database "so this scales", or asks what is needed for horizontal scaling.

## The state domains

Never answer this as one question. Split it first:

| Domain | Contents | Owner | Access path |
|---|---|---|---|
| **Runtime state** | sessions, turn journals, checkpoints, pending interruptions, provider credentials, agent revisions | the runtime | public SDK/service API only |
| **Application state** | run records, event log, approval decisions, artifacts, tenant/user ownership, idempotency keys, audit | your app | your database |
| **Working state** | scratchpad notes, active plan/tasks, compacted facts, artifact references | the app's agent run engine | scoped tools and application database |
| **Durable user memory** | explicit user/project facts with provenance, confidence, and lifecycle controls | the application | explicit memory APIs/tools |

The app stores runtime *identifiers* (a session reference), never runtime tables. Do not collapse working state into chat history or durable user memory: scratchpad data is temporary, private to its run/session scope, quota-bound, and retained only by policy. Promotion from scratchpad to durable memory must be explicit and auditable.

## Where the scaling blocker actually is

In a prototype, the runtime's local directory is rarely the blocker. Look for these four first, all in application code:

1. An in-memory run registry (`Map<runId, Run>`). Dies on restart; another node cannot see it.
2. Approvals parked as JS promises / callbacks. A decision cannot survive a deploy or be claimed by a second node.
3. A single JSON file as the store. Whole-file rewrite, single writer, no concurrency.
4. SSE/websocket listeners held in process memory. Node B cannot serve Node A's stream.

Making those durable — append-only event rows, lease columns with a conditional claim or `FOR UPDATE SKIP LOCKED`, `LISTEN`-backed fan-out — usually reaches multi-node *API* scaling with the runtime still embedded. That is the cheap win and should be the default recommendation.

Scaling *agent execution* itself (shared workers, separate execution environments, sandboxed tools) is a different project requiring the runtime's service/cluster deployment path plus containers and an orchestrator. Say so plainly, and tag it as infrastructure rather than a code change.

## Probe before recommending

Never infer runtime capability from a TypeScript option, a README capability table, or a changelog. Types routinely declare options the pinned binary cannot execute. Verify:

1. Install the real dependency at the **pinned** version.
2. Stand up a throwaway database (own cluster, own port, own data dir — never a shared instance).
3. Point the runtime at it via the documented option.
4. Start it and read the actual failure rather than a summary.

A failure like `relation "version" does not exist` while every Postgres query in the binary is present means the storage backend is *readable but not creatable* at this version: there is no migration path, and the declared option is unusable. Confirm by checking the binary's own subcommands and the SDK's exported API for a `migrate` entry point; if neither exists, the option is not usable.

Entry-check list before concluding "supported":
- runtime `--help` subcommand list includes a migration/init command;
- SDK `dist/*.d.ts` exports a migration API;
- the failure is not merely a connection/auth/schema-name problem (check identifier rules — some runtimes require a prefixed schema name).

See `references/runtime-store-probe.md` for the full worked sequence and the exact failure signature.

## Recovering swallowed child stderr

Managed-runtime SDKs typically drain the child process's stderr so diagnostics do not leak into application logs, surfacing only a generic `OutcomeUnknown` / "process exited". To see the real error:

1. Write a wrapper that execs the real binary with `2>>/tmp/<probe>.log` (see `scripts/capture-child-stderr.sh`).
2. Pass the wrapper as the runtime's executable/runner option.
3. Re-run, then read the log file.
4. Also read the **database server's own log** — a failing statement there names the exact missing object and SQL, which is stronger evidence than the wrapper's single summary line.
5. Clean up: stop the throwaway cluster, delete its data dir, and remove probe scripts from the repo so they do not appear in the working tree.

## Deliverable shape

Answer as phases against the four blockers above, each tagged with whether it needs new infrastructure. Include the concrete schema (runs, events with a sequence column, approvals with a uniqueness key on `(run_id, action)` for idempotency) rather than describing tables in prose. Flag any phase that changes session semantics (for example moving from scratch sessions to durable ones with persisted references and `resumeSession`) as needing explicit approval before implementation.

Do not present an unverified "just point it at Postgres" as the fix.

## Supporting files

- `references/database-backed-agent-workspace.md` — schema, scratchpad contract, context compaction, artifacts, delegation boundaries, and verification for a full agentic workspace.
- `references/runtime-store-probe.md` — full worked probe: exact failure signature, the control run that isolates the variable, how each easy explanation was ruled out, and the cleanup checklist.
- `scripts/capture-child-stderr.sh` — drop-in wrapper to interpose between the SDK and the runtime binary it spawns.

## Pitfalls

- Treating a declared SDK storage option as a supported capability without running it.
- Recommending the runtime's cluster/service deployment before fixing in-memory run state — that is the expensive path to a problem the app owns.
- Leaving probe scripts, throwaway databases, or installed test servers behind; remove them and verify a clean working tree.
- Forgetting that scaling the API tier does not isolate tool execution: app-registered tool callbacks still run with application privileges, and a disabled sandbox is not isolation. If the agent ever gains shell/file tools, isolation is a separate decision.
- Conflating the runtime's state directory with the product's artifact/decision store in documentation, which is what usually provokes the "just use a database" question in the first place.
