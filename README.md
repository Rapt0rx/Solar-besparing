# Solar Home Energy — V2.9.3

Mobile-first historical solar, battery, prepaid electricity and water dashboard backed by Supabase. **No live monitoring, polling or inverter control.**

[Open the app](https://rapt0rx.github.io/Solar-besparing/v2/index.html) · [Developer guide](v2/README.md) · [Audit](v2/AUDIT.md) · [Release history](CHANGELOG.md)

## Features

| Screen | Function |
| --- | --- |
| Main | Selectable monthly solar generation, home electricity usage, grid import, best recorded solar day, estimated water usage, observed daily water average and modelled investment payback |
| Solar | Analysis, Savings, Electricity and System tools; existing battery, MPPT, loss analysis, financial modelling, meter reconciliation and historical import |
| Water | Monthly meter overview, raw interval trends, water readings |
| Readings Input | Dedicated electricity, top-up and water entry form |

## Architecture

Static HTML/CSS/native JavaScript modules on GitHub Pages. Supabase Auth and owner-scoped PostgreSQL tables supply private data. A publishable key is public by design; never commit passwords, service-role keys, private receipts or telemetry exports. No external JS dependencies. Sessions stay in memory. The root redirects to the canonical V2 page; GitHub Pages should publish main / (root).

## Reporting rules

- Main, Solar and Water share a historical month selector. Solar day/week navigation uses calendar dates; full-history production hours are independent. The initial month is the latest month containing energy summaries, otherwise the latest active meter month. Missing energy values show a dash. Partial coverage is labelled.
- Water month-boundary intervals are apportioned by elapsed time; estimates are labelled and averages use only observed interval duration. Raw water units remain unconfirmed.

- PowerTrack meter timestamps determine recorded balance/loading chronology. Receipt dates determine documented purchase spending, not when meter credit becomes available.
- Owner-excluded records are retained for audit but omitted from active reports. Original values and timestamps remain intact.
- Measured PV generation, energy-balance residual, potential unused PV, and financial savings are different measures.
- Actual receipt cash costs are distinct from modelled avoided electricity costs. Partial days/months, provisional tariffs and historical forecasts are labelled.
- Raw CSV imports do not automatically regenerate daily, hourly or loss summaries.

## Development

Serve the repository with a local HTTP server (e.g. `python -m http.server 8000`) and open `/v2/index.html`. Use a configured Supabase account. Do not write synthetic readings to production. Run `node --experimental-default-type=module v2/tests/regression.mjs` (Node 22; no packages needed). See the developer guide for schema and test details.

## V2.5.0 Utilities

Prepaid consumption is calculated from consecutive active balances plus reconciled loaded units. The first reading establishes the opening balance; unmatched and estimated loading intervals remain unresolved. The Utilities screen reports monthly within-month usage separately from cross-month intervals, and water trends remain in raw register units. Entry preview is advisory; it does not write records. The separate unloaded-token inventory remains planned.

## V2.8 data integrity

Scheduled Pi minute imports now generate daily loss and hourly summaries on finalization. Historical recovered minute averages remain separate from original telemetry. The explorer can display either source. The new [Pi synchronization script](v2/pi/daily_sync_v28.py) requires installation on the existing Pi; it validates staged downloads and verifies uploaded row counts. Existing finalized partial days are reported, not automatically overwritten. Historical hourly reconstruction differs slightly from archived daily calculations; neither is silently forced to match. Unused-solar scenarios are unavailable on recent minute-import days and are not inferred.

## Known limitations

Production browser/device regression, separate unloaded-token workflow, calibrated battery efficiency/curtailment, water unit conversion, offline queue and complete database bootstrap/migration history remain outstanding. The previous Sheets-based version is preserved on the backup branch `backup/pre-v2-main-2026-11-28`; do not merge it back into V2.
