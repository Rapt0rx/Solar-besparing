# Solar Home Energy V2.0 — Supabase development preview

V2 is the canonical app, promoted to main. The previous version is preserved on the backup branch. The root redirects to this app.

## What it does
- Uses the existing Supabase project via a public publishable key and authenticated REST calls. No service-role key, account password, telemetry export or household records are committed.
- Signs in using an existing email/password account. Sessions and retrieved records are held only in memory; refresh tokens are renewed within a session. Reloading the page requires sign-in.
- Reads daily energy statistics, settings, meter readings and purchases with row-level security.
- Shows calendar filters anchored to the latest recorded day and flags partial or missing days. Grid independence uses fully covered daily records only; it is not a live measurement.
- Uses the database function in database/solar_save_entry.sql to save readings, including atomic top-ups, with idempotent same-value retries. No persistent offline journal yet; keep the form values and timestamp on an uncertain save, then retry. An expired session requires sign-in.
- Calculates monthly estimated avoided energy cost and a provisional 2027 seasonal scenario from private Supabase tariff records. Separates recorded cash purchases from estimated energy costs; incomplete months and unverified tariffs remain labelled. Financial totals are lifetime, independent of energy range filters.

## Test instructions
Serve this branch using a local HTTP server or a separately configured development preview. Open /v2/index.html. Sign in with your own Supabase account. Confirm recorded totals and latest meter reading, check each tab and date period, then test an actual new reading only when you have one to record. No deployment has been configured by this change.

## Verification completed
12 pure-model assertions passed (date boundaries, missing and zero data, completeness, time conversion and invalid entry validation). Database transaction tests exercised authenticated save, identical retry, conflicting purchase, invalid reading, and water entry; all test changes rolled back. A different authenticated identity saw no existing history. Anonymous execution denied; authenticated function uses invoker rights. At the first integration test, counts were 113 meter records and 36 daily summaries; historical purchases were migrated in the following milestone. No end-to-end browser login or HTTP request test has yet been performed.

## Next milestones
Verify configured tariffs against municipal schedules and missing purchase slips; import raw telemetry; complete chart parity for utility history, offline queue and live synchronization; test sign-in, writes and deployment. The Supabase security advisor flags leaked-password protection disabled; review availability and enable if supported by the plan. Never publish private import CSVs or secret keys.

## Financial migration milestone
Purchase records matched against original meter timestamps; missing costs and estimated units preserved. Monthly tariff configuration for 2026–2027 imported without claiming official verification. 13 financial model assertions passed, and the committed model was exercised against the live database's daily and tariff rows. No household financial values or source spreadsheet identifiers are included in this repository. Browser and deployed HTTP tests remain outstanding.

## Detailed energy analytics milestone
Daily PV power thresholds, energy bands, battery-full durations and inverter-input low voltage durations are stored in `solar_daily`. A separately secured `solar_hourly_profile` table contains a fixed historical time-weighted 24-hour profile. Original export intervals are held at the left endpoint, split at hour boundaries, and excluded if over 120 seconds or missing either endpoint. The bands reconcile to the existing daily PV totals within rounding. All selected-date charts use daily summaries; the fixed-period hourly chart is explicitly labelled. Battery power direction remains signed, and low voltage is not treated as proof of a municipal outage. 12 new pure-model tests passed, the committed code was syntax-checked and the model was run against live Supabase data. Raw sensor import was subsequently completed and source-reconciled. Full browser regression and live polling remain pending.

## Release status
See AUDIT.md for the promotion audit. Raw telemetry was imported using the signed-in batch importer. The original source export window remains labelled on the hourly profile. V2 does not yet update summaries automatically after importing new raw data.

## V2.1 historical UI
The premium mobile design uses the existing authenticated database records. Home defaults to the latest recorded day, with a separately labelled recent seven-recorded-day trend. Presets and custom dates affect Home and Energy only; Savings and Utilities remain full-history views. Daily charts display up to the latest 60 recorded dates within the selected range; totals include the whole range. Missing values and partial coverage are labelled. Receipt dates are shown where available, otherwise recorded meter timestamps. No live monitoring or polling is included. Raw intraday charts, offline entries and periodic historical synchronization remain pending.

## V2.2 — historical 24-hour explorer
Open Energy → 24-hour explorer. Choose a date within the daily-summary history, then Load selected day. Previous/next buttons load adjacent dates. Uses only signed-in owner's raw telemetry, with paginated date-bounded queries. Group selectors use consistent units; negative power is preserved without assigning a direction. The SVG chart uses raw sample vertices; gaps/nulls break the line. Tap or move sample slider to inspect an actual timestamp; 1/2/6/12/24-hour windows can pan independently. There is no live monitoring. Raw data loaded in memory and cleared on sign-out. New raw dates require daily summaries to be present before they become selectable. No database changes.

## V2.3 performance analysis
Energy → Performance analysis follows the reporting period. Full-day solar average and best day require complete PV coverage; signed battery energy and SOC time use valid observed coverage. MPPT output shares require both trackers to have 24-hour coverage. Optional user-entered capacities are in memory only and reset on sign-out. True battery efficiency and PV conversion efficiency remain unavailable without additional physical measurements. No live polling or DB changes.

## V2.3.1 system specifications
The owner-scoped settings record supplies confirmed equipment ratings and installation cost. More → System specifications displays this information. The performance calculator seeds the confirmed array rating on sign-in; scenario overrides reset on sign-out. Rated battery storage is not treated as usable capacity. No invoice document or customer details are stored in this repository.

## V2.3.2 equipment defaults
The owner-private settings provide MPPT array ratings and recommended battery energy. Manufacturer-based energy is a scenario (rated energy times recommended DoD); actual inverter reserve and battery sign remain unconfirmed. User overrides stay in memory and clear at sign-out. No private equipment records are committed.

## V2.3.3 battery reserve
The owner-private minimum SOC setting seeds the scenario as rated energy × (1 − minimum SOC/100). This is a nominal operating-window estimate, not a measured usable capacity or an inverter control command. Manufacturer recommended energy remains separate. Battery sign convention remains unconfirmed.

## V2.4 financial dashboard
Savings separates known purchase cash, receipt-backed units, estimated energy avoidance, investment recovery and 2027 seasonal scenarios. Tariff calculator supports marginal blocks in a selected tariff month with user-entered previously purchased monthly kWh. Excludes token rounding, free units and fixed charges. Utilities balance forecast uses a 7–30 day uninterrupted meter interval after the latest top-up; no depletion date for stale readings, usage under 0.1 kWh/day or forecasts exceeding a year. No background monitoring or live polling.

## V2.4.1 reporting reconciliation
Meter and purchase tables include excluded_from_reporting and exclusion_reason. The client omits excluded records from active calculations and preserves them in More → Excluded records & reconciliation. Unexplained active balance increases are displayed as unresolved, not purchases. Original PowerTrack timestamps remain authoritative.

## V2.4.2 losses and efficiency
Daily loss_analysis JSON is derived privately from aligned 1–120 second raw intervals (left hold, split at local hour/day boundaries, both endpoints present). Positive battery power empirically corresponds to charging; positive grid is interpreted as import. Residual = PV + signed grid − load − signed battery. It is unexplained energy, not isolated inverter loss. Hourly non-full PV reference uses p75 of daily mean output with at least five dates and 15 minutes per date/hour. Full SOC (both endpoints ≥99%) during 08–16 SAST compared against this fixed reference; positive differences form an illustrative scenario, not measured curtailment. New imports need recalculation of derived summaries. No live polling or financial savings adjustments.
