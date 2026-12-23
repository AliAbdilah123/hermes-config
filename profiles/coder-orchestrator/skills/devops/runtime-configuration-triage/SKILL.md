---
name: runtime-configuration-triage
description: Diagnose integrations that remain “not configured” after environment variables are added; identify the serving runtime, restart it safely, and verify effective configuration without exposing secrets.
version: 1.0.0
license: MIT
metadata:
  hermes:
    tags: [deployment, environment, systemd, integrations, troubleshooting, verification]
    created_by: agent
---

# Runtime Configuration Triage

Use when an application or provider integration still reports “not configured” after environment variables were added, or when the user asks to restart and verify configuration.

## Workflow

1. **Identify the exact target environment.** Distinguish preview/dev from production. Do not infer the serving runtime from the repository or public product name. Check domain routing and active services/processes; one checkout may simultaneously back a systemd preview, standalone development process, and cloud deployment.
2. **Inspect the runtime definition.** For systemd, inspect `WorkingDirectory=`, `EnvironmentFile=`, `ExecStart=`, host, and port with `systemctl cat <unit>`.
3. **Check presence, never values.** Parse the named environment file and report only `set`/`missing`. After restart, inspect `/proc/<pid>/environ` and print only expected variable names. Never expose API keys, tokens, full phone numbers, or secret-bearing response bodies.
4. **Restart the correct runtime.** Environment files are loaded at process start; editing them does not update a running process. Restart only after proving the unit serves the requested environment.
5. **Verify service health after restart.** Confirm it remains active after a short delay, capture the new/current PID, and inspect recent logs for crash loops.
6. **Probe the provider directly.** Make the smallest safe read-only API request using the configured values. Report only status and non-secret invariants such as profile-ID match, connection/paired boolean, or allowlist count.
7. **Probe the public target.** Confirm the exact domain responds plausibly. A redirect to login can be healthy for a protected app; do not demand HTTP 200 blindly.

## Completion Evidence

A restart command succeeding is insufficient. Require all of:

- correct runtime identified;
- service remains active;
- expected variable names exist in the running process;
- provider read-only probe succeeds;
- target public route responds plausibly.

## Pitfalls

- Do not claim cloud/production secrets are absent because local `.env` lacks them or cloud CLI credentials are unavailable.
- Do not restart a similarly named but unrelated service.
- Source code referencing `process.env` is not evidence that the deployed process received the values.
- If configuration verifies but the UI error persists, confirm the browser is using the same environment/domain, then reproduce the authenticated endpoint there.

## References

- `references/systemd-provider-env-verification.md` — compact command pattern for systemd environment reload and provider verification.
