# WhatsApp MCP account-linking triage

Use when a WhatsApp bot recognizes a linking-token message but says linking failed while the web UI remains unverified.

## State boundaries

1. **Subscription/access:** may be active while identity remains unlinked.
2. **Profile verification:** inspect `whatsapp_verified_at` or equivalent.
3. **Challenge lifecycle:** inspect `created_at`, `expires_at`, and `used_at`.
4. **Provider configuration:** verify base URL, API key, and package-specific profile ID in the running process.
5. **Provider profile attachment:** inspect the exact selected profile; global MCP configuration is insufficient.
6. **MCP transport/auth:** authenticated `initialize` against the exact public URL.
7. **Tool discovery:** authenticated `tools/list`, asserting the linking tool name.
8. **Tool execution:** direct call with a fresh token, preserving the exact error response.

## Evidence interpretation

- Bot chats normally → channel/model reachable only.
- Bot recognizes token format → prompt/tool-selection awareness only.
- MCP server count > 0 → server attached only.
- `tools/list` includes the tool → discovery works, execution still unproven.
- Challenge `used_at = null` → verification did not complete.
- Profile verification remains null → UI polling is correctly reporting false.

## Compact sequence

1. Confirm subscription and verification independently.
2. Confirm a fresh challenge and note its expiry.
3. Inspect provider profile attachment/status/tool count.
4. MCP `initialize` with production-equivalent auth.
5. MCP `tools/list` and assert expected tool.
6. Direct tool call before token expiry.
7. Trace the returned error to provider auth, input schema, verification RPC, profile sync, or persistence.
8. Recheck challenge consumption and profile verification.

## Common trap

A button labeled “I sent the message” commonly performs status polling only. If the token remains unused, fixing or repeatedly clicking that button cannot complete linking; diagnose bot-to-tool execution instead.
