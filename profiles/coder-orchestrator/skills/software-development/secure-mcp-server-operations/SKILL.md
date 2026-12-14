---
name: secure-mcp-server-operations
description: Design, implement, deploy, and verify authenticated remote MCP servers that expose bounded application or server operations to external agents without turning a bearer token into unrestricted shell access.
version: 1.0.0
metadata:
  hermes:
    tags: [mcp, security, operations, authentication, deployment]
---

# Secure MCP Server Operations

Use when an external agent or service must connect **to this project/server as an MCP client**, especially when requested tools include deployment, service control, logs, Git, database status, or command execution.

## Establish direction before configuration

Distinguish these two architectures explicitly:

- `hermes mcp add ...` makes Hermes an MCP **client** connecting outward.
- An external system connecting to this server requires an MCP **server** exposed through stdio or, for remote clients, HTTPS Streamable HTTP.

Do not generate or discuss a “current token” until inspection proves an MCP endpoint and its authentication configuration actually exist. A random token has no effect until the server validates it.

## Required discovery

Before implementation:

1. Inspect the live reverse-proxy route, application service, working directory, environment-file wiring, process user, and current public URL.
2. Inspect repository branch, `HEAD`, remotes, and dirty/untracked paths. Preserve unrelated work and do not silently switch branches or create a worktree.
3. Identify the MCP client’s supported transport and authentication format. Prefer HTTPS Streamable HTTP for a remote/shared client.
4. Ask what capabilities the client needs. Classify them as read-only application data, narrowly defined writes, operational controls, or unrestricted administration.
5. If unrestricted administration is requested, replace it with the narrowest practical operation allowlist and state the security boundary plainly.

## Security ceiling

Never expose a generic public tool such as `run_command(command: string)`, arbitrary shell, arbitrary SQL, arbitrary file read, arbitrary Git arguments, or arbitrary systemd unit names. A leaked bearer token would become remote code execution.

Instead expose typed, fixed-purpose tools. Typical operational tools include:

- application health and version;
- service status for one fixed unit;
- recent sanitized logs with bounded line count;
- Git revision/status for one fixed repository;
- build, restart, or deploy through fixed argv or a reviewed script;
- migration status or a fixed migration command;
- public/local health verification.

For every mutating tool:

- use fixed executable + fixed arguments, not shell interpolation;
- validate bounded inputs at the MCP boundary;
- set execution timeouts and output limits;
- run as the existing unprivileged application user;
- allow only project-specific paths and service names;
- serialize conflicting operations;
- emit an audit record without secrets;
- return sanitized, structured results.

Do not expose environment files, tokens, private keys, raw process environments, credential stores, or unrestricted logs. Redact credential-shaped output defensively.

## Authentication and token handling

1. Generate a dedicated high-entropy token only after the endpoint contract exists (for example, `openssl rand -hex 32`).
2. Store it in a root- or service-readable environment/credentials file excluded from Git; never hardcode it in source, nginx config, changelog, tests, shell history, chat, or command output.
3. Compare bearer tokens in constant time where the runtime supports it.
4. Return `401` for missing/invalid credentials without revealing which check failed.
5. Configure the client with `Authorization: Bearer <token>` through its secret-management UI or environment injection.
6. Support deliberate rotation: install new secret, restart/reload server, update client, verify, then revoke old secret.
7. Treat TLS as mandatory for remote bearer authentication.

## Implementation workflow

1. Write protocol/auth tests first: unauthenticated rejection, invalid-token rejection, authenticated initialization, tool listing, one read-only tool, and one bounded mutating operation where authorized.
2. Prefer the project’s existing server/runtime and dependencies. Add the official MCP SDK only when native protocol support would be longer or less correct.
3. Keep MCP logic behind a small route/module and reuse existing application/service functions rather than duplicating business logic.
4. Preserve the application’s existing root route. Add a dedicated `/mcp` endpoint or a separate internal MCP service proxied at `/mcp`.
5. Update the project changelog without including credentials.
6. Use the required coding agent when project policy requires it, then independently inspect the diff and run fresh tests.

## Deployment and verification

A `200` from the public URL is not sufficient. Verify the protocol and auth boundary:

1. Build and run focused tests.
2. Restart the actual service and confirm it is active.
3. Verify missing token is rejected publicly.
4. Verify invalid token is rejected publicly.
5. With the real token supplied only through a protected environment variable or secret file, perform MCP initialization and `tools/list` against the public HTTPS endpoint.
6. Invoke one harmless read-only tool and confirm structured output.
7. If a mutating tool is included, exercise the least destructive representative action and verify its real side effect plus audit entry.
8. Confirm logs and responses contain no token or environment-secret leakage.
9. Commit only task-owned files and push the intended branch after verification.

See `references/remote-operations-checklist.md` for a concise threat model, capability template, and release checklist.

## Pitfalls

- Giving client-side `hermes mcp add` instructions when the user needs a server endpoint.
- Inventing a token before checking whether authentication exists.
- Treating possession of a token as sufficient authorization for arbitrary shell access.
- Protecting `/mcp` only in nginx while allowing an unprotected alternate path or local bypass.
- Accepting user-controlled command fragments, repository paths, units, SQL, or log selectors.
- Claiming connection success from an HTTP status without completing MCP initialize and tool discovery.
- Printing the token while inspecting systemd, nginx, environment files, or test output.
