---
name: external-bot-account-linking
description: Diagnose account-linking failures across a web app, messaging bot, provider profile, MCP server, and token-verification backend.
---

# External Bot Account Linking

Use when a messaging bot recognizes a linking message but the account remains unverified, or when a web “I sent the message” control appears ineffective.

## Core rule

Prove each boundary independently. Channel reachability, token recognition, MCP attachment, tool discovery, tool execution, and durable account verification are different facts.

## Workflow

1. Inspect subscription/access and account verification as separate state.
2. Inspect the newest linking challenge: creation, expiry, and consumption timestamp.
3. Trace the web control from click handler to status endpoint; do not label it broken merely because status remains false.
4. Verify the running app has provider configuration for the account’s package/profile.
5. Inspect the exact provider profile selected by the app, including attached MCP servers, connection status, last error, and tool count.
6. Authenticate to the exact public MCP endpoint and call `initialize`.
7. Call `tools/list`; assert the required linking tool is discoverable.
8. Invoke that tool directly with a fresh token before expiry and capture the exact error.
9. Fix only the boundary demonstrated to fail, then verify challenge consumption and persisted verification state.

See [WhatsApp MCP account-linking triage](references/whatsapp-mcp-account-linking-triage.md) for evidence interpretation and a compact diagnostic sequence.

## Pitfalls

- An active subscription does not imply a linked messaging identity.
- Normal bot replies prove only that the channel/model is reachable.
- Recognizing token syntax does not prove a tool was called.
- A nonzero MCP server count proves attachment, not discovery or execution.
- Reissuing tokens cannot repair missing profile attachment, stale tool sync, bad auth, or backend execution errors.
- Status polling cannot complete linking; it only observes persisted verification.
- Never request long-lived secrets in chat. Use fresh single-use tokens only when direct execution diagnosis requires them.

## Verification

The task is complete only when all are true:

- the fresh challenge has a non-null consumption timestamp;
- the account’s verification timestamp is populated;
- the web status endpoint reports verified;
- one authenticated bot command resolves the linked account successfully.
