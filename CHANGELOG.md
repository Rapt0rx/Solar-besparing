# V2.9.3 — Stability

Data-derived system health, missing completed-day alerts in the app, day/week navigation, regression and mocked browser tests, and operational procedures. Existing telemetry and timer remain unchanged.

# V2.9.2 — Usability

Monthly comparisons, shared colors, light/dark mode, daily graph details and reading buttons.

# V2.9.1 — Coverage display

Solar production graph flags coverage strictly below 95% without changing data or calculations.

# V2.9.0 — Simplified dashboard

Prepaid comparison and full-history solar-hours line graph.

# V2.8.0 — Data integrity

Separate historical gap recovery, protected original summaries, automated daily loss and hourly statistics, checked finalization, recovery-only explorer, scenario coverage labels, latest summarized date and staged Pi sync script. CI regression and syntax checks added. Pi installation and authenticated device verification remain required; partial finalized days are not automatically overwritten. Historical hourly reconstruction remains a separately labelled calculation.

# V2.7.0 — Four-page monthly dashboard

Dedicated Readings Input page, best solar day and investment payback overview.

# V2.6.0 — Three-page dashboard redesign

Main: five monthly metrics, Solar: analysis/savings/electricity/system, Water: monthly overview and historical readings. Shared month selector and movable entry form. Preserve all historical source data, existing tools and missing-data indicators. Water cross-month estimates labelled; automatic historical processing and separate unloaded-token workflow remain pending.

# V2.5.1 — Battery Behaviour hotfix

Request battery_covered_seconds with daily data so coverage-aware battery analytics receive valid inputs. Clarify observed versus complete-day values and charging/discharging labels. Add API projection regression checks. No database changes; separate purchase-only/unloaded-token workflow is still pending.

# V2.5.0 — Utilities management, first milestone

Add active prepaid interval history, opening-balance reconciliation, monthly usage/loaded units/cash, cross-month separation, timestamp warnings, raw water interval trends and advisory entry preview. Expand reusable regression tests; no database migration or historical record changes. Separate purchase-only/unloaded token inventory is still pending.

# V2.4.3 — repository audit

Refresh README and audit; fix SQL terminator, report pagination, stale tariff results and elapsed forecasts; separate loading and receipt timestamps; align battery evidence labels. Add validated telemetry constraint and dependency-free regression tests. No historical values changed.

# V2.4.2

Historical energy-loss analysis based on time-aligned measured channels, empirical battery sign convention, SOC-qualified efficiency proxy, and separate full-SOC historical solar reference-gap scenario. Residual is not an isolated physical loss. Scenario value is not added to financial savings. Existing measurements unchanged.

# V2.4.1

Respect owner-private reporting exclusions on meter readings and inferred purchases. Preserve original timestamps and values. Show excluded records and unexplained active balance increases under More; never fabricate purchases from those increases.

# V2.4.0

Financial evidence cards, investment recovery breakdown, monthly modelled energy cost comparison, monthly recorded cash purchases, progressive prepaid tariff estimator and guarded balance forecast. All figures derived from owner-private records; historical partial months, provisional tariffs and stale/low-usage forecasts are labelled. No live data or database changes.

# V2.3.3

Use owner-confirmed minimum SOC for the nominal battery operating-window estimate; keep manufacturer recommended energy separate. No changes to inverter controls or historical data.

# V2.3.2

Load owner-confirmed MPPT allocations and manufacturer-derived recommended battery energy from private settings. Battery capacity in analytics is explicitly a scenario, not measured usable capacity or a configured reserve. No live monitoring added.

# V2.3.1

Load confirmed system specifications from private settings. Automatically seed the array rating for normalized analytics; rated battery capacity and MPPT allocation remain separate from user-entered usable capacity and scenarios. No private invoice details committed to GitHub.

# V2.3.0 — 2026-11-28

Coverage-aware historical solar, battery and MPPT performance cards. Optional session-only system specifications enable specific yield, capacity factor and battery throughput-equivalent estimates. No unverified battery sign convention, efficiency or equipment rating is assumed. No live monitoring, schema change or data mutation. 23 model assertions including checks on actual historical summaries passed.

# V2.2.0 — 2026-11-28

Historical 24-hour telemetry explorer: select dates, navigate days, inspect actual samples, compare all power/solar/MPPT/battery power/SOC/grid voltage, zoom 1/2/6/12/24 hours and pan across the day. Reads only the selected SAST day via existing owner-scoped Supabase API, with keyset pagination and no continuous polling. Missing sensor values and gaps over 120 seconds break paths. Historical summaries and raw rows unchanged. Physical-device testing remains required.

# V2.1.0 — 2026-11-28

Premium historical-reporting redesign: mobile icon navigation, selected-period solar dashboard and recent trend, custom historical date ranges, selectable daily solar/load/MPPT bar charts, expandable detailed analytics, investment recovery visualization and receipt-aware utility history. Existing Supabase authentication, calculations, meter entries and import workflow retained. No live polling or monitoring. 5 range assertions and 19 mocked UI assertions passed; HTML nesting and ID references checked. Physical-device/browser regression remains outstanding.

# V2.0 — 2026-11-28

Supabase-backed V2 promoted to main after data and code audit; legacy root preserved in backup branch. Root forwards to canonical V2. Existing preview links remain supported.

# Changelog

All notable changes to the Solar savings app. Versions follow MAJOR.MINOR.PATCH:
MAJOR for changes that need a new sheet layout, MINOR for new features or screens, PATCH for fixes.
The current version is in `VERSION`, at the top of the script in `index.html` (`VERSION`) and in `sw.js`.
The Google Sheet keeps its own history on its "Change log" tab.

## 1.7.0 - 2026-11-22
- New Meter page (sixth tab) for the prepaid meter: units left, use over the last 7 days, a chart of the reading over time with top-ups and the solar start marked, a comparison of meter use with the inverter's grid import (use per day before and after solar), the list of top-ups with cost and price per kWh, and the latest readings.
- "Add a reading in the sheet" button opens the sheet on the Prepaid Meter tab (it asks once for the sheet link and remembers it on the device; the app itself stays read-only).
- Reads the new "mstat" and "meter" rows on the sheet's App data tab.

## 1.6.0 - 2026-11-21
- Power page: line graph of sun hours each day (hours with solar output above 100 W), with a dashed average line. Tap or drag across it, or use the arrow keys, to read a day. Shows the average and the total sun hours for the chosen period.
- Reads the new sun-hours value (column U of the "level" rows on the sheet's App data tab).

## 1.5.0 - 2026-11-21
- New Power page (fifth tab): average hours a day above each solar power level (500 W to 7,000 W), where the energy is made by 1 kW power band, and the daily peak output. Choose 14 days, 30 days or All; partial days are left out.
- Reads the new "level" rows on the sheet's App data tab (from the Solar Power Levels tab).

## 1.4.0 - 2026-11-20
- Warning banner when the newest day in the sheet is 3 or more days old (change `STALE_DAYS` in `index.html` to adjust). Not shown for demo data.
- Days flagged as partial in the sheet are tagged "partial day" and left out of the average solar a day, the best day and the average battery-full hours.
- The sheet's App data tab now carries a partial-day flag in column J.

## 1.3.0 - 2026-11-20
- Demo data is now sample numbers, so no personal figures are stored in the public repo.
- The typical-day chart shows the dates it covers; the home screen shows the date the data runs to.
- Version number in the app footer; the service worker cache is named after the version.
- Switching back to the app only refreshes the data after 5 minutes.
- Added CHANGELOG.md and VERSION.

## 1.2.1 - 2026-11-20
- Fix: months with negligible use (placeholder values) are ignored, so Home no longer shows December 2027.

## 1.2.0 - 2026-11-20
- Four pages with a tab bar: Home, Days, Months, Battery.
- Month-by-month stats: savings, solar, home use, grid, average solar a day, best day, share covered.

## 1.1.0 - 2026-11-18
- Redesign: payback shown as a charging battery, tap-through daily chart, ledger of totals, typical day, battery range rows.

## 1.0.0 - 2026-11-18
- First GitHub Pages release: live data from the published "App data" CSV, offline copy, installable (manifest, service worker, icons).

## How to release a change
1. Edit the files and decide the new number (patch for a fix, minor for a feature).
2. Change `VERSION` in `VERSION`, `index.html` and `sw.js` to the same number.
3. Add an entry at the top of this file.
4. Upload the changed files to the repo and commit with the version in the message, e.g. "v1.3.1: fix ...".
