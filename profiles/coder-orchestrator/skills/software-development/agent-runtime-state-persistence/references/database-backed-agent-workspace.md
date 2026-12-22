# Database-backed agent workspace

Use this reference when planning a complete agentic runtime rather than only moving runtime sessions into a database.

## Minimal persistence model

Store separate rows rather than one mutable JSON blob:

- `scratchpad_entries`: owner, run/session scope, key, content, revision, expiry, timestamps.
- `run_tasks`: ordered plan items, state, dependencies, parent task, assigned agent, bounded result.
- `run_checkpoints`: provider-neutral compact state, source step range, referenced app/grant versions.
- `artifacts`: owner, producing run/step/tool, MIME type, hash, size, storage reference.
- `delegations`: parent/child run, immutable brief, grant subset, budget, deadline, status, result reference.

## Scratchpad contract

Expose narrow tools: `put`, `get`, `list`, `delete`, and scoped search. Require:

- owner plus run/session filters in every query;
- per-entry and per-scope byte quotas;
- optimistic `expected_revision` updates;
- stable pagination and deterministic ordering;
- TTL/retention cleanup;
- SQLite FTS before adding embeddings.

Scratchpad holds concise operational notes, sourced facts, active plans, and references—not hidden chain-of-thought. Do not display it in ordinary chat or copy it wholesale into audit events.

## Context compaction and resume

Before context limits, checkpoint a structured summary: objective, confirmed sourced facts, decisions, completed tasks, active task, unresolved questions, artifact references, and recent messages. Keep raw steps in the audit/event store, but feed the model only the compact checkpoint plus necessary recent context. On resume, fail closed if the app version, grants, or connector binding changed incompatibly.

## Delegation

A child run receives an immutable brief and explicitly selected facts/artifacts, not the parent's entire scratchpad. Child grants must be a strict subset of parent grants. Bound depth, fan-out, concurrency, tokens/tool calls, wall time, and total budget. Persist wait/cancel/result state so parent and child survive restart.

## Verification

Test quota exhaustion, revision conflicts, cross-owner and cross-run isolation, FTS scoping, deterministic compaction, forced-restart resume, retention cleanup, artifact hash mismatch, delegation loops, and capability escalation attempts.
