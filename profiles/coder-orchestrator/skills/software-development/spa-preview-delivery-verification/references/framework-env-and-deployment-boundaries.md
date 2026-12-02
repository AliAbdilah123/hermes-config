# Framework env and deployment boundaries

Use when an auth/provider integration works differently locally and on a deployed SPA/Worker.

## Triage

1. Reproduce the exact public API route with valid input and capture status/body. A malformed or disposable test identity may trigger validation or anti-abuse before the reported failure.
2. Inspect env files in the application's actual build root. Re-check after user updates; files may be added mid-session.
3. Verify framework prefixes: Next.js client values use `NEXT_PUBLIC_*`; Vite uses `VITE_*`. A parent-directory `.env` is not proof the app loaded it.
4. Run the canonical production build and record its environment banner (for example, Next.js reporting `Environments: .env.local`). Build success proves local loading only.
5. Compare safe provider identifiers (project ref/domain), masking all keys.
6. Treat these as separate boundaries:
   - local/build-time env;
   - generated artifact;
   - deployed Worker/runtime secrets;
   - live public behavior.
7. Do not claim production is fixed until the artifact is deployed and the exact public flow passes.

## Common pitfall

A registration UI and reachable endpoint prove that email signup is implemented, not that the deployed endpoint uses the intended provider project. Conversely, a provider error alone does not prove a provider is disabled; stale or wrong deployment configuration can produce the same symptom.
