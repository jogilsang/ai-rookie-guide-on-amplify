# Platform spike (2026-12-25, Tokyo, Basic plan, throwaway app, deleted afterwards)

| Question | Observed |
|---|---|
| Can this account create a Basic backend? | Yes, status READY |
| Redeploy time, static front end + migration | 26-27 s |
| New table, signed-out read | 401 / 42501 (no grant) |
| `using (true)` select policy, user B reads | 200, returns user A's row (leak) |
| `aws amplifygen3 db lint` on that leak | `(0 rows)`: not flagged |
| Deploy-time security lint without the local image | Skipped with a warning (set `AWS_AMPLIFY_LINT_PULL=1`) |
| `Prefer: tx=rollback` | Not honoured, the row was written |
| CORS from a deployment's own URL | Allowed; unrelated origin not allowed |
| `X-Frame-Options` on the site | Not set |
| `plugins.anonymous` | Rejected: not a supported plugin |
| `emailAndPassword` omitted from `backend.auth` | Sign-up and sign-in disabled |
