# Reference extraction audit

Inspected read-only on October 17, 2026: E:\Secretary Trial Management\Secretary Trial Management\cwags_trial_management-master.

- `src/lib/obedienceRules.ts`: self-contained September 2020 ruleset, reference verification date October 16, 2026. Retained descriptions, point catalogs, deductions, general NQ conditions, thresholds, segment limits and ordering validation. No service dependencies.
- `src/lib/rallyScoreSheetPdf.ts` and `public/templates/rally/rally-judge-sheet.pdf`: professional one-participant/round sheet, logo-safe metadata areas and temporary embedded first-page PDF or image map. Retained standalone exporter and authorized template.
- `src/lib/scentScoreSheetLayout.ts`: grouping by date/class, paired-round dog alignment by registration, blank unmatched round rows; capacities 20 dogs single-round and eight dogs paired-round. Retained pure pagination logic.
- `public/cwags-logo.png`: existing permitted branding.
- `src/lib/cwagsClassNames.ts`: standard ordered class catalogue, copied as static data for seven Rally, five Obedience, and 15 Scent names. Games excluded. Used consistently by dropdowns, spreadsheet validation, and the Excel template's class list.
- `src/lib/divisionUtils.ts`: Rally division codes and display labels A, B, TO, and JR. Retained as static UI options; no placement or database behavior imported.
- `src/app/dashboard/trials/[trialId]/obedience-plans/page.tsx`: inspected read-only for planner interaction behavior: fixed-position locks, linked performance blocks, block movement, insertion before mandatory endings, and clearing removed Figure 8 section selections. Reimplemented these locally as pure functions without importing the page or its services.

The original Obedience PDF exporter and five templates, plus the Scent workbook exporter, are now reused as documented in reference-parity.md. No database, auth, Supabase, finances, entries service, dashboard, Games or RLS was imported. Source files were copied individually; the source repository was never edited.

The reference verification date is provenance, not a claim that these rules remain current. The app links to the official rulebook and directs users to verify current forms.
