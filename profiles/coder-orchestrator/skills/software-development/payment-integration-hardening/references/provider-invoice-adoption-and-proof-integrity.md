# Provider invoice adoption and payment-proof integrity

Use this checklist when checkout creation may have succeeded remotely but the response was lost.

## Fail-closed invoice adoption

A reconciliation lookup must succeed before another create attempt. On transport error, non-2xx response, malformed JSON, or an incomplete/mismatched invoice, keep the local attempt retryable and stop; do not fall through to POST.

Adopt only when every field is present and matches the durable local intent:

- non-empty provider invoice ID;
- exact external ID;
- exact amount and currency;
- explicitly resumable provider status (for Xendit invoice checkout, `PENDING`);
- non-empty HTTPS checkout URL on the provider allowlist.

Reject paid, expired, failed, unknown, or missing status for resume/adoption. Validate the create response to the same standard before exposing its URL. Derive the provider-global idempotency key from durable local identity plus immutable intent, not directly from a caller key whose uniqueness is only local to a user or membership.

Tests must prove: failed lookup causes zero POSTs; malformed/incomplete/mismatched lookup causes zero POSTs; each disallowed status and bad URL is rejected; one exact pending invoice is adopted; concurrent/duplicate finalization settles benefits once.

## Payment-proof integrity

Magic-byte checks are insufficient. Enforce the size ceiling, decode the entire image with a real decoder, and accept only the approved formats. For an image-only contract, allow exactly JPEG, PNG, and WebP—do not silently broaden it to PDF.

Use randomized storage names and private handlers. Download access should be restricted to the uploader and the roles that can actually review settlements; a broader managerial role must not inherit access accidentally.

Tests should use valid decoded images plus truncated/header-only, oversized, wrong-format, foreign-owner, and unauthorized-role cases. Header-only fixtures prove a vulnerability, not validation.
