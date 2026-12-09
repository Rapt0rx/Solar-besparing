# V2.9.3 operational checklist

## Keep the stable import
The installed V2.8 script remains the active production script. The optional `pi/daily_sync_v293.py` is a candidate, not installed by GitHub Pages. It uses the same checked RPC and leaves finalized dates untouched. It retries each pending day twice and continues to later dates after a failed day. The process exits nonzero if any fail; the next scheduled run retries unfinalized dates. It writes an atomic private `sync_status.json` with start/end timestamps, successful days and error types. The existing retrieval wrapper does not reliably report local versus cloud, so the status explicitly says source unreported. Do not infer source or Pi completion from the browser refresh time.

Before installing: inspect the live Pi configuration and journal; test the candidate using mocked upload/finalization, including failures and recovery; check the 7200-second service timeout against backlog size; back up the installed script, retain its owner/mode, install only after tests pass. Keep 00:15 SAST timer, MQTT, AdGuard, networking and inverter settings unchanged. A day lost while Solar Assistant was off is a genuine gap, not a value to reconstruct. A wholly missing day may remain pending; do not create a zero-energy summary to silence the alert.

## Backups
On Supabase Free, keep independent encrypted backups. Use the official Supabase CLI database dump workflow (or pg_dump with a compatible PostgreSQL version) for schema and data, including private solar schemas and historical backups. Verify command options against the installed CLI help and current Supabase docs. Do not put database credentials or exports in GitHub. Store copies locally and off-device. Restore into a separate isolated test database, never the production project, and compare row counts, unique keys, owner identifiers, RLS, grants, energy totals, triggers and RPC behavior. Account recovery/auth backup requires separate verification. Record backup date, size, checksum and restoration results. Do not claim restoration is tested until it has been performed.

## Database integrity hardening
Existing daily rows cannot be updated/deleted by the app role. The legacy finalization RPC and direct owner-scoped daily INSERT remain possible. A future migration must enforce the checked path, verify configured ownership and preserve the existing triggers/analytics. Test against a restored copy, including unauthorized calls, existing-day idempotency, wrong count, successful new day and rollback. Do not revoke direct INSERT alone: the existing invoker finalizer requires it.

## Verification
- GitHub CI checks synthetic data and mocked browser responses; it does not authenticate against production.
- On the real phone, test sign-in, all four pages, both themes, charts, Settings, failed refresh and sign-out. Avoid saving test meter values in production.
- Inspect systemd logs and the actual last timer trigger on Pi-Mqtt. Verify real local/cloud fallback without editing network settings.
- Review database size monthly. Keep raw telemetry and historical daily summaries; do not delete data merely to save storage without a verified archive.

