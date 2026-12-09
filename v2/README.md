# Solar Home Energy V2.9.3 — Developer guide

## Run and deploy
- Canonical app: `v2/index.html`; root redirect: `index.html`.
- GitHub Pages: main branch, /(root). Serve locally over HTTP; sign in with an existing configured Supabase account. Actual deployment and device login must be verified separately.
- No build step or external JS library. Native ES modules; Node 20+ for local regression checks.
- `node v2/tests/regression.mjs` executes offline pure-model regression checks using synthetic fixtures.
- No live polling, inverter commands, persistent session storage or offline private-data cache. The root legacy manifest/icons are retained for compatibility; the empty legacy service worker does not provide offline functionality. If an older installed version serves stale pages, clear its site data/service worker and reopen the canonical URL.

## Code map

| File | Responsibility |
| --- | --- |
| app.js | Auth, REST pagination, epoch guards, UI, reporting exclusions, manual save and importer orchestration |
| model.js | Numeric values, reporting periods, daily totals, entry validation |
| finance.js | Progressive monthly blocks, avoided-cost model and seasonal scenario |
| financial-tools.js | Marginal tariff calculator, receipt analysis, prepaid forecast and remaining payback |
| detail.js / performance.js | Historical energy bands, battery, solar and MPPT summaries |
| intraday.js | Explicitly loaded date-bounded raw samples, gaps, pan/zoom and inspection |
| losses.js | Aligned energy balance, SOC-qualified ratio and separate reference-gap scenario |
| import.js | Strict prepared-CSV parsing |
| utilities.js | Historical interval reconciliation, receipt/load chronology, monthly rollups, raw water changes and advisory entry preview |
| config.js | Public Supabase URL and publishable key only |
| database/ | SQL function definitions and telemetry integrity constraint; not a complete fresh-install schema |

## V2.8 database additions

Owner-read-only solar_telemetry_recovery stores nonoverlapping historical minute averages separately. solar_daily_pre_recovery preserves original summaries and is admin-only. Private schema solar_internal stores pre-upgrade loss/hourly backups and per-day hourly aggregates. Daily insert triggers generate aligned minute loss analysis and refresh the hourly profile. The checked finalizer validates expected row count and alignment before invoking the existing finalizer. No synthetic readings are required for testing. The hourly profile covers available recorded dates rather than a fixed period; reconstructed historical totals may differ slightly from archived daily calculations. Missing opportunity scenarios stay null.

## Database contract (original core tables)

Seven owner-scoped public tables: solar_settings (equipment and investment), solar_daily (coverage-aware statistics and loss_analysis JSON), solar_hourly_profile (fixed historical profile), solar_telemetry (signed power/SOC/voltage), solar_meter_readings, solar_purchases, solar_tariffs. Each table has RLS and owner-filtered authenticated reads; anonymous reads denied. Both RPCs use invoker privileges with an empty search_path. Raw telemetry has a composite owner/timestamp key and constrained observed values. Manual meter/purchase records are owner-writable, imported evidence is protected by source-based policies. Direct manual writes can bypass the atomic RPC workflow; future permissions and entry integrity need further hardening.

## Historical data and timing

- Supabase timestamps are UTC; display and calendar grouping use Africa/Johannesburg. Preserve original PowerTrack timestamps. A purchase receipt may be dated separately from a recorded loading event; never move a meter timestamp merely to match a receipt.
- Manual top-ups currently save recorded loading and amount together atomically; full separate token purchase/loading allocation (including unused tokens) is not implemented.
- Owner-excluded readings and purchases stay in the database with reasons and are omitted from active calculations. The audit lists them and unexplained increases; do not invent purchases or consumption for unresolved intervals.
- Original per-sensor exports are the canonical source for daily derivations. Left-hold integration skips gaps over 120 seconds and missing endpoints, splits local day boundaries. Merged nulls may not distinguish absent samples from explicit source nulls; do not silently regenerate existing summaries using a different policy.
- Prepared CSV header: recorded_at,load_w,grid_w,pv_w,battery_w,soc_pct,grid_v,mppt1_w,mppt2_w. Sorted unique UTC ISO timestamps; empty sensor cells mean missing. Up to 200,000 rows/20 MB; 500 per RPC. Identical retries are safe; different values at an existing timestamp reject the batch. Raw imports alone do not regenerate summaries or expose newly imported dates in the explorer.

## Calculation semantics

Home and Energy filters are anchored to latest recorded day; Savings and Utilities use full active history. Partial data is flagged, not filled. Charts cap displayed dates where indicated. Grid independence and normalized daily performance require complete days. Tariff blocks begin at 0, 50, 350, 600 kWh; verified flags mean cross-checked transcription plus municipal VAT notice, not direct inspection of the original NERSA PDF. Fixed charges, token rounding, deductions, free units and export revenue are excluded. Forecast uses complete load/grid days and provisional seasonal factors, not actual future weather/tariffs. Known cash paid is not energy consumed. Payback is modelled, not financial return. Prepaid estimate uses uninterrupted 7–30-day post-load meter interval, suppresses stale/very low/long/past projections.

## Energy balance and opportunities

Daily loss_analysis is computed privately from aligned intervals (1–120s, both endpoints available; split at hour/day boundaries). Positive battery power strongly correlates with SOC increases; negative with declines. Positive grid is assumed import; signed reverse readings are not sold energy. Residual = PV + signed grid − load − signed battery. It includes unknown measurement and conversion effects, not verified isolated inverter losses. Discharge/charge ratio is not round-trip efficiency; comparable-day ratio only uses complete days with start/end SOC within 2 points. The full-SOC reference gap compares 08:00–16:00 output at SOC ≥99% against historical hourly p75 non-full daily means (SOC <95%, ≥5 dates, ≥15 observed minutes/date/hour); weather and demand confound the result. No scenario energy/value is added to savings. Recalculate derived loss summaries after new historical imports.

## Verification and outstanding work

See [AUDIT.md](AUDIT.md) and [CHANGELOG](../CHANGELOG.md). Test sign-in/out, refresh, all five tabs, custom ranges, raw-day fetch, tariff quote, exclusion audit, manual save/retry with a genuine new reading, import duplicate handling and mobile display before calling production verified. Automated derived summary refresh, full schema migration baseline, secure token-separated workflow, water conversion, offline support, independently verified physical efficiency and full browser testing remain pending.

## V2.5.0 Utilities management — first milestone

Utilities uses all active (non-excluded) meter readings. The first active electricity reading establishes the opening balance. For subsequent intervals, use = previous balance + non-estimated loaded units − next balance. Loading records must have a matching meter timestamp. Negative results, estimated or unmatched loads and duplicate timestamps are unresolved and excluded, not inferred purchases. A reconciled decline is conditional on completeness of recorded loads and balances. Report rate = reconciled usage / actual elapsed days; charts show rates over unequal reading intervals, not daily measurements. Monthly usage includes only intervals wholly within that local month, with cross-month usage listed separately in the ending month. Cash uses receipt month, falling back to load month only if no receipt date is available; fallback count is visible. Receipt times later than recorded loading are flagged, never corrected automatically. The opening purchase is included in cash and loaded-unit totals but is not added to opening-balance consumption again. Water uses observed raw register increases and excludes decreases/resets; no litre conversion or tariff assumption. Entry preview warns about duplicate timestamps, unexpected increases/decreases and retrospective entries without performing a write. Manual top-ups still use the existing atomic save RPC; no separate unloaded-token inventory or multiple-token allocation has been introduced. No database migration or original record edits were needed for this milestone.

## V2.5.1 battery hotfix
The daily API projection now includes battery_covered_seconds. Observed energy includes partial days; complete-day averages require 86400 seconds. Regression checks exercise the projected fields, not only manually constructed full records. No schema change. Separate purchase/load inventory is still pending.

## V2.6.0 three-page redesign
Main contains only the five requested monthly metrics, with a shared Main/Water reporting month selector. Default to the latest recorded energy month or latest active meter month if no energy data exists. Solar retains Analysis, Savings, Electricity and System as secondary tabs; only Analysis shows its existing date-range controls. Water has monthly metrics, historical raw-unit charts, readings and the shared entry form. Energy coverage uses each channel's covered seconds. Water month-boundary allocation assumes a uniform interval rate only within observed intervals; no extrapolation and no conversion to litres. Missing values display a dash, not zero. Existing calculations and IDs retained; no schema changes. Automatic historical data processing remains pending despite the UI release number.

## Stability and operations

Settings shows a data-derived health summary, not live Pi status. Completed calendar dates missing after 02:15 SAST are flagged. Solar Assistant downtime is preserved as actual missing data; do not fabricate readings. Browser tests use synthetic data, not production credentials. See `OPERATIONS.md` for deployment and backup procedures.
