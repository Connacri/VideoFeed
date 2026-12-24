# Offline sync protocol

## Local write path

1. Generate UUID `event_id`.
2. In one SQLite transaction insert `watch_events` and `outbox`.
3. Update UI immediately from local state.
4. Sync worker sends pending events with the current user JWT.
5. Upsert into `watch_history` using `event_id` conflict key.
6. On server acknowledgement, mark/delete outbox row in a transaction.

## Retry

- Exponential backoff with jitter and bounded maximum delay.
- Retry network errors, 429 and 5xx.
- Refresh auth session before retrying 401; if refresh fails, pause sync and require login.
- Do not retry 403 indefinitely; it indicates policy/authorization failure.
- Preserve pending outbox rows across process death.

## Conflict policy

History is an append-oriented event log. `event_id` gives idempotence. If multiple progress snapshots are generated for the same watch session, use distinct event IDs and optionally add a `session_id`; aggregate the latest `occurred_at` for resume position. Never overwrite another user's history.
