# Security model

- Supabase Auth issues the user JWT. The app persists session tokens using the SDK's secure storage integration where available; validate the chosen storage adapter on Android.
- Rust receives only the current access token and public Supabase URL/key.
- Every database request is authenticated and evaluated by RLS.
- `service_role` is server-only and must never be placed in app config, CI build args or mobile assets.
- Admin role assignment is an operator-controlled action. The signup trigger always creates `user`.
- Validate all provider URLs against exact allow-listed hostnames. Never fetch arbitrary URLs from an admin-provided URL without SSRF protections if server-side metadata fetching is added.
- Do not scrape provider pages or extract media streams.
- Keep event IDs stable across retries for idempotent history sync.
- Use TLS; do not log JWTs, passwords, signed URLs or user tokens.
