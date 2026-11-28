# Solar Home Energy V2.0

V2 is the current main application. The repository root forwards to the single canonical app at `v2/index.html`. Existing /v2/ links are supported. GitHub Pages should publish main / (root).

- Email/password sign-in with the existing Supabase account; session data remains in memory.
- Daily solar, household, grid, MPPT and battery summaries; historical hourly profile.
- Provisional financial model and manual electricity/water entries.
- Owner-scoped raw CSV importer, no private CSVs or secret keys in the repository.
- Historical summaries and raw telemetry are independent; importing raw data does not regenerate daily statistics.

The pre-promotion main branch is preserved at `backup/pre-v2-main-2026-11-28`. Do not merge old Google Sheets code back into V2. Live sync, raw intraday charts, offline support, verified tariffs and full browser regression testing remain outstanding. See v2/README.md and v2/AUDIT.md.
