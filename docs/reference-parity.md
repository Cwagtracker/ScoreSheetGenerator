# Standalone extraction of the management score sheets

Authoritative read-only source: `E:\Secretary Trial Management\Secretary Trial Management\cwags_trial_management-master`.

| Feature          | Reused source                                                                                         | Standalone adaptation                                                                                                                                                                                                          |
| ---------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Rally PDF        | `src/lib/rallyScoreSheetPdf.ts` and original Rally judge PDF                                          | Event/round/team values supplied from local state; asset URLs honor the hosting path. No replacement design.                                                                                                                   |
| Obedience PDF    | `src/lib/disciplineScoreSheetPdf.ts` and all five `public/templates/obedience-pdf/level-N.pdf` assets | Type-only interfaces extracted; rules import redirected. Original table geometry and text retained; the draft watermark is omitted as requested.                                                                               |
| Scent workbook   | `src/lib/scentScoreSheetWorkbook.ts`                                                                  | Layout import redirected; optional callback exposes its existing styled cell model for PDF preview. PNG bytes copied into an owned array for TypeScript compatibility. Workbook layout/OOXML and print setup remain unchanged. |
| Rules            | `src/lib/obedienceRules.ts`                                                                           | Catalog, descriptions, deductions, points and required positions retained. Additional finite-score validation and strict opening-block ordering remain.                                                                        |
| Scent pagination | `src/lib/scentScoreSheetLayout.ts`                                                                    | Same class/round grouping, capacity, registration alignment and missing-round blanks.                                                                                                                                          |
| Planner          | `src/app/dashboard/trials/[trialId]/obedience-plans/page.tsx`                                         | Same row descriptions/deductions, One Heeling exercise one score explanation, Figure 8/combination buttons, rule locks, linked follower, split controls, notes and NQ list; independent React/CSS presentation.                |

Management-only services are not carried over: Supabase, trial/entry retrieval, authentication, SQL migrations, server submission and account roles. Local event details and spreadsheet imports supply the data instead. Save Draft downloads JSON; finalization is browser-local. Games remain excluded.

The management program exports Scent as XLSX, not PDF. That original XLSX is available directly. The standalone PDF preview renders the same worksheet cells, merges, fills and half-scale geometry, using Helvetica instead of Calibri. It is not represented as an original management-program PDF exporter.

Automated parity checks compare all five Obedience adapter outputs to the reused exporter at the text/coordinate level, including split-Heeling plans; compare Rally output with its reused exporter; and compare Scent worksheet XML, embedded logo and print settings with the reused workbook generator. Source SHA-256 values are recorded in `reference-manifest.json` for traceability.

Single-round Scent sheets now use Scent 1–4 headings and a wider identity field in place of the repeated Round column. Every single-round row includes P/F, including blank rows; wholly blank paired sheets also include P/F throughout. These are requested standalone changes to the original workbook layout.

Blank identification fields stay empty for handwriting, replacing dash, Pending, Not set and TBA placeholders.

Judge names are optional: otherwise valid courses can be finalized and printed with an empty judge box for handwriting.

Three standalone sheet modes progressively add header details and participants. Blank mode suppresses header values in the PDF and Scent Excel export, retaining the selected Obedience class. Single-round Scent rows alternate white and blue.

Preview PDFs are usable print sheets. The standalone exporter omits the red draft banner, including when the course is still saved as a draft.

Blank mode automatically previews all three disciplines and preserves the selected one- or two-round Scent layout. Incomplete Obedience courses display the standard template until their required course choices are supplied.

Scent manual entry uses a Round dropdown (first, second or both), replacing checkboxes and the numeric running-position field. Preview-side competitor controls renumber positions, regenerate the class PDF and update its batch record.

Rally body layout is revised for handwriting: a 300 x 175 point map at upper left, deduction reminders alongside, and two columns of eleven 25-point-high stage rows below, with separate original and retry notes plus final deductions. The shared PNG logo is embedded directly; the old Rally PDF template is removed.

The Rally totals section restores the reference labels STATION DEDUCTIONS, OTHER COURSE POINTS, TIME FAULTS and EXCESS RETRY POINTS, with full-width distributed writing fields, retries/limit/time, totals/result and reason/signature.

Rally map/deductions and notes are lifted 12 points toward the header; recovered space sits above the signature line. Deduction reminders use 8.2-point text with 12-point baseline spacing.

Rally uses the shared cwags-logo.png image directly. The old rally-judge-sheet.pdf asset and its fetch path have been removed.
