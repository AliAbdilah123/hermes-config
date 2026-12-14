# Remote MCP Operations Checklist

## Threat model

Assume the bearer token can eventually leak through client logs, screenshots, browser storage, support exports, or an operator mistake. Design each MCP tool so token compromise grants only the documented narrow capability—not a general shell.

Primary risks:

- remote code execution through arbitrary commands or interpolated arguments;
- credential theft through file reads, environment inspection, or unsanitized logs;
- privilege escalation through generic systemd, sudo, Git hook, package-manager, or migration controls;
- denial of service through concurrent builds/restarts or unbounded output;
- false verification from testing HTTP reachability rather than MCP protocol behavior.

## Capability declaration template

For each proposed tool, write:

```text
Tool:
Purpose:
Read-only or mutating:
Fixed executable/function:
Accepted inputs and bounds:
Allowed path/service/database scope:
Timeout and output cap:
Audit fields:
Failure behavior:
Verification action:
```

Reject the tool if any field needs “arbitrary,” “any,” or raw shell text.

## Safe implementation patterns

- Fixed argv: `spawn("systemctl", ["restart", FIXED_UNIT], { shell: false })`.
- Fixed repository cwd; never accept paths from MCP input.
- Enumerated action values mapped server-side to fixed functions.
- Bounded `lines`, `limit`, date ranges, and payload sizes.
- Mutex/queue around build, migration, deploy, and restart operations.
- Separate read-only tools from mutating tools so clients can selectively enable them.
- Structured JSON results with exit status, short sanitized output, timestamp, and audit ID.

## Release gate

- [ ] HTTPS public endpoint exists at the intended path.
- [ ] Empty/missing bearer token returns `401`.
- [ ] Invalid bearer token returns `401`.
- [ ] Valid token completes MCP initialize.
- [ ] `tools/list` exposes only reviewed tools.
- [ ] Representative read-only invocation succeeds.
- [ ] Representative mutating invocation is bounded and audited.
- [ ] No tool accepts a command string, arbitrary path, SQL, unit, or Git arguments.
- [ ] Logs/responses do not contain the token or environment secrets.
- [ ] Service runs unprivileged with explicit timeouts/output caps.
- [ ] Changelog updated; token absent from Git diff/history.
- [ ] Task-only commit pushed after fresh verification.
