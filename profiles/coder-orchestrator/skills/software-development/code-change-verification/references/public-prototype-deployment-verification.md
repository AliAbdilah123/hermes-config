# Public Prototype Deployment Verification

Use this checklist when delivering a public web prototype backed by a local service, reverse proxy, and optional AI provider.

## Deployment sequence

1. **Make runtime mode explicit.** Do not infer demo versus real-provider mode only from ambient credentials. Support an override such as `DEMO_MODE=1`, while allowing credentials to enable real mode when absent. This prevents inherited service credentials from silently making a public demo billable.
2. **Build first.** Run tests, type checks, and the production build before service installation.
3. **Install the service with explicit boundaries.** Set working directory, port, production environment, restart policy, and keep secrets outside committed files.
4. **Wait for readiness.** A successful service start does not mean its socket is immediately listening. Poll a health/bootstrap endpoint or wait for a listening log signal; do not treat one immediate failed curl as the verdict.
5. **Verify the proxy's actual include tree.** Put the virtual host in a directory that the active nginx configuration includes. Conventional `sites-enabled` may be ignored on customized hosts. Confirm with rendered configuration that the intended `server_name` block is loaded, then syntax-check and reload.
6. **Verify three layers independently:** direct loopback backend, reverse proxy with the intended Host header, and public HTTPS through DNS/CDN.

## Agent-flow verification

For streaming approval-gated workflows, a landing-page HTTP 200 is insufficient:

1. Create a representative run through the public API.
2. Read the public event stream.
3. Assert expected stages arrive: context load, tool activity, draft, approval request.
4. Submit approve or deny through the public endpoint.
5. Confirm completion and persistence after re-fetch or restart when promised.

Never expose provider credentials in browser code, logs, screenshots, or final responses.

## Browser E2E truthfulness

API probes, HTML fetches, and screenshots are useful evidence but are **not** browser E2E. A browser E2E claim requires a real browser to load the public route and perform the important interaction path, including clicks/forms and visible-state assertions. If browser automation or screenshot capture fails, report the narrower evidence actually obtained and leave browser E2E incomplete.

Minimum browser path for an approval-gated prototype:

- dashboard renders without fatal console errors;
- a record/detail opens;
- an agent run starts;
- live timeline events become visible;
- approval controls appear;
- approve or deny works;
- resulting artifact/status survives reload when persistence is promised;
- responsive viewport has no obvious overflow.

## Delivery claims

Before saying READY or complete, ensure every requested item has direct evidence: test, build, running service, public route, public browser E2E, changelog, commit, and push. If no Git remote exists, say push is blocked and do not treat a local commit as equivalent to pushed delivery.
