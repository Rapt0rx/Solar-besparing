# Solar Home Energy — V2.5.0

Mobile-first historical solar, battery, prepaid electricity and water dashboard backed by Supabase. **No live monitoring, polling or inverter control.**

[Open the app](https://rapt0rx.github.io/Solar-besparing/v2/index.html) · [Developer guide](v2/README.md) · [Audit](v2/AUDIT.md) · [Release history](CHANGELOG.md)

## Features

| Screen | Function |
| --- | --- |
| Home | Latest recorded day, historical trends, generation, usage and meter balance |
| Energy | Date filters, daily and monthly graphs, historical 24-hour explorer, MPPT/SOC metrics, aligned energy balance and separate unused-PV scenario |
| Savings | Estimated avoided energy cost, modelled investment recovery, seasonal forecast, receipt-backed purchases and progressive tariff calculator |
| Utilities | Historical prepaid consumption, monthly reconciliation, separate loading and receipt timestamps, interval graphs, entry preview, cautious balance forecast, raw water usage |
| More | Confirmed system specifications, excluded-record audit, unexplained balance increases, manual historical CSV import |

## Architecture

Static HTML/CSS/native JavaScript modules on GitHub Pages. Supabase Auth and owner-scoped PostgreSQL tables supply private data. A publishable key is public by design; never commit passwords, service-role keys, private receipts or telemetry exports. No external JS dependencies. Sessions stay in memory. The root redirects to the canonical V2 page; GitHub Pages should publish main / (root).

## Reporting rules

- PowerTrack meter timestamps determine recorded balance/loading chronology. Receipt dates determine documented purchase spending, not when meter credit becomes available.
- Owner-excluded records are retained for audit but omitted from active reports. Original values and timestamps remain intact.
- Measured PV generation, energy-balance residual, potential unused PV, and financial savings are different measures.
- Actual receipt cash costs are distinct from modelled avoided electricity costs. Partial days/months, provisional tariffs and historical forecasts are labelled.
- Raw CSV imports do not automatically regenerate daily, hourly or loss summaries.

## Development

Serve the repository with a local HTTP server (e.g. `python -m http.server 8000`) and open `/v2/index.html`. Use a configured Supabase account. Do not write synthetic readings to production. Run `node v2/tests/regression.mjs` (Node 20+; no packages needed). See the developer guide for schema and test details.

## V2.5.0 Utilities

Prepaid consumption is calculated from consecutive active balances plus reconciled loaded units. The first reading establishes the opening balance; unmatched and estimated loading intervals remain unresolved. The Utilities screen reports monthly within-month usage separately from cross-month intervals, and water trends remain in raw register units. Entry preview is advisory; it does not write records. The separate unloaded-token inventory remains planned.

## Known limitations

Production browser/device regression, automatic historical ingestion and derivation, separate unloaded-token workflow, calibrated battery efficiency/curtailment, water unit conversion, offline queue and complete database bootstrap/migration history remain outstanding. The previous Sheets-based version is preserved on the backup branch `backup/pre-v2-main-2026-11-28`; do not merge it back into V2.
