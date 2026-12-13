---
name: feature-llm-via-9router
description: Use when implementing application features that need an AI/LLM API. Route requests through the local OpenAI-compatible 9router with model `general`, keep credentials server-side, and verify one real generation end to end.
version: 1.0.0
author: Hermes Agent
license: MIT
metadata:
  hermes:
    tags: [llm, ai, 9router, openai-compatible, application-features]
    related_skills: [provider-backed-ai-applications]
---

# Feature LLM via Local 9router

## Overview

Use the existing local 9router instead of adding a provider SDK or calling a public model API directly.

Default contract:

- Base URL: `http://127.0.0.1:20128/v1`
- Chat endpoint: `POST /chat/completions`
- Model: `general`
- Authentication: `Authorization: Bearer $NINEROUTER_API_KEY`

Keep the supplied API key in server environment/configuration only. Never commit it, log it, return it from a status endpoint, place it in browser code, or persist it in frontend storage.

## When to Use

- A backend, web app, worker, or CLI feature needs text generation, extraction, classification, summarization, or structured output.
- The feature can use an OpenAI-compatible chat-completions API.

Do not use this contract to claim image, audio, or video generation without verifying and implementing the corresponding 9router endpoint and response shape.

## Minimal Implementation

1. Inspect the repository for an existing server HTTP client and configuration pattern. Reuse it; do not add an AI framework or provider abstraction for one provider.
2. Read the key from `NINEROUTER_API_KEY` in the server process. Fail with an actionable configuration error when absent.
3. Keep the base URL and model server-controlled. Use the defaults above unless the task explicitly requires configuration. If user-selectable models are required, enforce a server-side allowlist.
4. Add the smallest server-side function or endpoint that:
   - validates and bounds input;
   - sends JSON to `/chat/completions` with model `general`;
   - applies a bounded timeout;
   - caps response size;
   - handles transport and non-2xx errors;
   - extracts non-empty `choices[0].message.content`;
   - never substitutes fake output when generation fails.
5. Connect the UI or calling workflow to that server boundary. Show loading, success, and actionable failure states; preserve user input after failure.
6. Add one focused runnable check for request construction plus failure handling.
7. Run one real end-to-end request through 9router and verify the feature consumes the returned content correctly.

Completion means the real application path—not only curl or a mock—successfully calls local 9router with `general`, and no credential appears in client assets, logs, API responses, or committed files.

## Request Shape

```json
{
  "model": "general",
  "messages": [
    {"role": "system", "content": "Feature-specific instructions"},
    {"role": "user", "content": "Validated user input"}
  ]
}
```

Prefer non-streaming unless the product explicitly needs progressive output. 9router may return an SSE content type or append `data: [DONE]` even for a non-stream request; parse the first JSON object defensively rather than assuming the entire response body is one JSON document.

## Safe Manual Probe

Run from the server without printing the key:

```bash
curl --fail-with-body --max-time 60 \
  -H "Authorization: Bearer $NINEROUTER_API_KEY" \
  -H 'Content-Type: application/json' \
  http://127.0.0.1:20128/v1/chat/completions \
  -d '{"model":"general","messages":[{"role":"user","content":"Reply with exactly: 9router ready"}]}'
```

A models-endpoint `200` proves connectivity and authentication only. Release verification requires a real chat completion through the application's own server path.

## Error Contract

Handle these as explicit failures:

- missing server credential;
- empty or oversized input;
- connection refused or timeout;
- upstream non-2xx status;
- oversized or malformed response;
- absent choices or empty content.

Return stable, display-safe application errors. Do not expose the internal key, raw authorization headers, or unnecessary upstream diagnostics.

## Verification Checklist

- [ ] `systemctl --user is-active 9router.service` reports `active`.
- [ ] The server reads `NINEROUTER_API_KEY`; the browser never receives it.
- [ ] Requests use `http://127.0.0.1:20128/v1/chat/completions` and model `general`.
- [ ] Input, timeout, and response size are bounded.
- [ ] Non-2xx, malformed, and empty responses are tested.
- [ ] One real generation succeeds through the application's actual path.
- [ ] Repository secret scan and built-client inspection show no credential.

## Common Pitfalls

1. Calling 9router directly from browser code exposes the credential. Proxy through the existing server.
2. Adding an OpenAI SDK for one POST request increases surface area. Prefer the language/runtime's existing HTTP client.
3. Treating any HTTP 200 as success misses empty or malformed provider output. Validate content.
4. Parsing the whole body as strict JSON can fail on 9router's trailing SSE terminator. Decode the first complete JSON object and ignore only a valid trailing `data: [DONE]` marker.
5. Logging complete requests can leak user content or authorization headers. Log only safe request IDs, timings, status, and bounded diagnostics.
