# Repository and database audit — 2026-11-29 / V2.4.3

Audited main at `133e40a1029a9d994be8d19fca30bdd6ee43d56c` and reviewed the resulting patch. Scope: recursive current-main file inventory, active JavaScript/HTML/CSS, root redirect and legacy assets, SQL function files, documentation, current Supabase permissions/policies/constraints, security/performance advisors. This is a source and database audit, not a penetration test, review of every historical branch/commit, or production browser certification.

## Findings and corrections

| Priority | Finding | Status |
| --- | --- | --- |
| High | Direct authenticated telemetry INSERT could bypass finite-range, nonempty and voltage validation in the import RPC. | Added and validated DB CHECK; existing rows unchanged. RPC still enforces future-date limit; direct inserts need equivalent future-date enforcement. |
| High | Leaked-password protection disabled (Supabase security advisor). | Open: enable in Auth if plan supports it. |
| Medium | Saved telemetry SQL lacked statement terminator after function body. | Fixed repository SQL. Existing deployed function was already installed. |
| Medium | Report pagination stopped on short page, risking truncation with smaller server cap. | Continues until empty; validates page size and bounds. Concurrent writes still lack snapshot isolation. |
| Medium | Receipt timestamp substituted for loading timestamp in purchase table. | Displays both independently, PowerTrack first; no historical timestamp edits. |
| Medium | Tariff quote could survive data refresh, or depletion forecast could point to a past date. | Clear stale quotes on refresh; guard stale, zero and elapsed projections. |
| Medium | Manual direct table writes remain possible, despite atomic save RPC. | Open: tighten grants/validation without breaking invoker RPC, design separate token/load lifecycle. Imported rows remain protected by source-scoped policies. |
| Medium | Raw imports leave derived summaries stale; cross-sensor null ambiguity affects reconstruction. | Open: reproducible source-preserving historical derivation and full schema migration baseline. |
| Medium | Root and V2 documentation contained obsolete roadmap/version and verification claims. | Rewritten to match current features and limitations. |
| Low | Legacy manifest/icons and empty SW remain; older installed clients could show stale cache. | Documented compatibility and recovery; no offline claims. |
| Low | Battery interpretation labels were inconsistent across screens. | Updated evidence-based labels; signed raw values unchanged. |

## Security checks

All seven solar tables: RLS enabled, anonymous SELECT denied. Owner SELECT policies use auth.uid() ownership. Meter/purchase INSERT/UPDATE/DELETE policies restrict manual records and ownership; UPDATE has USING and WITH CHECK. Both RPCs are SECURITY INVOKER with empty search_path, authenticated EXECUTE allowed, anon denied. Current config contains a publishable key, not a secret/service-role marker. No private telemetry CSV or receipt file is present in the current tracked tree. No full Git history secret scan or external penetration test performed. Performance advisor returned no findings; security advisor returned leaked-password protection warning. See https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection.

## Verification

All existing telemetry observations passed the new constraint; raw row and unique timestamp counts unchanged. Offline regression checks cover numeric handling, complete/partial days, tariffs, receipt date grouping, forecast guards, battery metrics, loss model, raw gaps and import validation. HTML ID/reference checks and JS syntax checks performed. Test fixtures are synthetic. Regression script is runnable with Node 20+; checks executed against fetched source in the audit environment, not a real browser.

## Open production work

Browser/mobile tests, actual Pages deployment, Auth leaked-password setting, future-date guard for direct inserts, atomic/manual permissions, separate purchase/load data model, automatic historical summaries, reproducible migrations, water units, calibrated efficiency/curtailment and optional offline workflow. No historical readings or financial amounts changed.

## V2.5.0 follow-up verification

Added pure interval reconciliation, water trend and advisory entry preview tests. Compared the committed utility model with the owner-private active database records, checked opening-balance handling and receipt/load separation, and retained reporting exclusions. No source records or schema changed. The review is source/model-based; real mobile browser, authenticated HTTP and Pages deployment tests remain outstanding. The token purchase-only/unloaded inventory workflow is not included in V2.5.0.

## V2.5.1 battery hotfix
Resolved missing battery_covered_seconds in daily projection. Tested exact projected fields against all current daily summaries, including a partial latest day, and added five projection/coverage regression assertions. No historical data changed. Browser deployment still needs confirmation.

## V2.6.0 three-page UI redesign
Added historical month model and three primary pages, retained original tools in Solar secondary tabs and Water. Verified monthly allocation against current database records and ran source-based regression and layout checks. No database writes. Authenticated mobile browser testing and Pages deployment verification remain outstanding.

## V2.8 data integrity

Production migrations added separate recovery storage, archived original summaries, nonoverlapping daily corrections, loss calculations, daily hourly aggregation, and checked minute finalization. Database rollback-only test exercised the authenticated finalization and both analytics triggers. All daily summaries have aligned loss calculations. Historical hourly reconstruction has a small difference from archived daily totals; investigate source methodology before changing those totals. Original opportunity scenarios retained; newer unsupported scenarios are null. No private telemetry or credentials committed. The new Pi script reports incomplete coverage, validates atomic downloads and checks counts, but does not automatically repair already finalized partial days. GitHub Actions runs pure model regressions and syntax checks; device testing and first scheduled upgraded Pi run remain outstanding.
