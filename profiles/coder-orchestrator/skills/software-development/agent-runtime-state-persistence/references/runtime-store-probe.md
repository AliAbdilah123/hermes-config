# Worked probe: is the runtime's Postgres storage actually usable?

Concrete sequence that produced a hard answer for `@openworkerai/harness-sdk@0.1.0-beta.6` on Linux arm64 with Postgres 16. Reuse the shape for any runtime that declares a database storage option.

## 0. What the types claimed

`node_modules/@openworkerai/harness-sdk/dist/types.d.ts`:

```ts
export type Storage =
  | { type: "sqlite" }
  | { type: "postgres"; connectionEnv: string; schema: string; caFile?: string; loopbackPlaintext?: boolean };
```

`Harness.start({ stateDir, sandbox: 'off', storage: { type: 'postgres', ... } })` type-checks. That is not evidence it works.

## 1. Throwaway database

Never reuse a service instance. Own cluster, own port, own data dir:

```sh
PGBIN=/usr/lib/postgresql/16/bin
initdb -D /tmp/owpg/data -U postgres --auth=trust
pg_ctl -D /tmp/owpg/data -o "-p 55432 -k /tmp/owpg -c listen_addresses=127.0.0.1" -l /tmp/owpg/pg.log start
psql "postgres://postgres@127.0.0.1:55432/postgres" -c "create database openworker;"
```

Note: on Ubuntu the `postgresql-16` *client* package ships `psql` without `initdb`/`pg_ctl`; the server package provides them. Check `ls /usr/lib/postgresql/<v>/bin` before assuming the server is installed.

## 2. Minimal probe

Start the runtime with only the storage option changed, nothing else:

```js
const harness = await Harness.start({
  stateDir: resolve('/tmp/ow-probe/state'),
  sandbox: 'off',
  storage: { type: 'postgres', connectionEnv: 'OPENWORKER_DB_URL', schema: 'ow_probe', loopbackPlaintext: true },
});
await harness.shutdown();
```

Observed: `HarnessError: Harness exited; reconcile durable state before retrying mutations` with `code: 'OutcomeUnknown'`. The SQLite variant of the identical script started and shut down cleanly — that control is what proves the storage option is the variable.

## 3. Recovering the swallowed stderr

The SDK drains child stderr (`child.stderr.on("data", () => {})`). Interpose a wrapper:

```sh
#!/bin/bash
exec node_modules/@openworkerai/harness-runtime-linux-arm64/bin/openworker-harness "$@" 2>>/tmp/ow-probe/harness-stderr.log
```

Pass it as `executable`/`runner`. The wrapper's log still only said `Harness host failed; inspect configuration and reconcile durable sessions`, so the decisive evidence came from the server side.

## 4. The decisive evidence: the database log

```
ERROR:  relation "version" does not exist at character 21
STATEMENT:  SELECT version FROM version WHERE singleton
```

The runtime connects fine, then queries a schema-version table that no one created. It reads the schema, it does not create it.

## 5. Ruling out easy explanations

- **Wrong schema name?** The runtime validates it. Its error strings include `PostgreSQL schema must be a lowercase ow_ identifier of at most 48 bytes` — a bare `openworker` schema fails for that reason. Retried with `ow_probe`: same `relation "version" does not exist`. So the name was never the issue, but the check is worth knowing.
- **Missing migration subcommand?** `openworker-harness --help` lists `prepare-directory, inspect-bundle, doctor, sandbox, serve, run, sessions` — no migrate.
- **SDK-side migration API?** `grep -ri migrat dist/*.d.ts` → nothing.
- **Is the backend even compiled in?** `strings <binary> | grep -i postgres` returns 65 hits including `sessions`, `events`, `history`, `submissions`, `attempts`, `controls`, `ow_pg_store`, and the distributed-session error strings. The capability is present; only the initial DDL is absent.

Conclusion: `storage: { type: 'postgres' }` is **declared but not initializable** at this pinned version. Migration tooling lives only in the separate service/cluster installer.

## 6. Recommendation that followed

Phase against the four application-level blockers, in order:

1. Durable run records, append-only event log, approvals with `unique (run_id, action)` for idempotency; approvals claimable rather than held in promises.
2. Durable sessions — persist `session.reference()`, reattach with `resumeSession`, inspect `session.state()` (`status`, `pending[]`, `canAcceptMessage`) before re-sending; stop closing sessions on the happy path.
3. `LISTEN`-based fan-out so any node can serve a run's SSE stream.
4. Only then consider the runtime's service/cluster deployment for shared workers — infrastructure work, not a code change.

## 7. Cleanup

Stop the cluster, delete the data dir, remove probe scripts and wrapper from the repo, and verify `git status` is clean before reporting. Leaving a probe file in `scripts/` is a silent working-tree change that will surprise the next commit.
