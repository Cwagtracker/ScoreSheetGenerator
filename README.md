# C-Wags Score Sheet Studio

A standalone browser app for Rally, Obedience Levels 1–5, and Scent score sheets. No Games, accounts, database, server uploads or trial-management services.

## Local setup

Use Node.js 24 LTS and npm.

```sh
npm ci
npm run dev
```

Open the localhost URL printed by Vite. The dev server binds to 127.0.0.1. Enter event and participant details, arrange the obedience course, resolve validation messages, then choose **Preview score sheets**. Inspect the PDF before downloading. Rally maps accept PDF (first page), JPG and PNG, up to 10 MB.

Participant details are optional and appear as the final setup step, after the obedience course planner. Leave handler, dog, and registration fields empty to print blank sheets for handwriting at the event. Blank Rally and Obedience sheets use the same identification fields as the reference; blank Scent pages provide the original 20-row or eight-team master grid. You can print extra copies from your PDF viewer. Event/class settings and obedience course validation still apply.

## Import all classes and print one PDF

The top of the page offers three sheet types: **Blank sheets**, **Event details only**, and **Event details and participants**. Blank sheets require only a discipline and, for Obedience, a class and exercise order; all other header and competitor fields print empty. Event details only prints the entered header without competitors. The participant option reveals the sample, setup instructions, upload and complete-trial PDF workflow.

In the participant option, Download the one **sample spreadsheet**, replace its fictional teams, and upload the edited `.xlsx`. A visible example shows the required block: Class on its own row, Judge on the next, Round on the next, participant headings, then one row per dog. Repeat the block for each class and round. The sample contains six classes and 24 entries, across two Rally, two Obedience and two Scent classes. No empty template or CSV download is offered.

Use the columns **Reg Number, Handler, Dog Call Name, Reg/FEO, Division, Jump Height**. Rally divisions are A, B, TO and JR. Jump heights are inches for Rally and Obedience. Keep registration numbers as text. Standard class names identify the discipline automatically. The importer also accepts existing flat tables and CSV files. Limits: first Excel worksheet, 5 MB and 500 participant rows. Invalid rows and duplicate registrations within a class/round block loading.

Choose **Add all classes to the sheets** to retain every class, judge, round and team. The class review table lets you edit individual classes without losing the others. Event name, club and date apply to every class. Each Obedience class has an independent course plan: resolve its required choices and select **Finalize for Printing**. Then **Download all classes in one PDF** combines every sheet in spreadsheet class order. The sample generates 18 Letter pages. Each imported Scent block prints its explicit round; repeat the class block for another round.

For generic sheets, continue to **Print blank sheets** below the upload box. Choose event/class/judge, leave participants blank, and preview/download that class. After importing a batch, **Make separate blank sheets** opens this workflow while keeping the batch available above.

All files are processed locally in the browser.

## Save your work

All editing state exists in memory in the browser tab. Reloading or closing the tab discards unsaved work. **Save project** writes a local file to your downloads folder; **Open saved project** restores it. These files contain the complete imported batch, participant details, event metadata and course plans. Older single-class project files still open. They are not synced or backed up by this app. Keep files in an appropriate folder and follow your club's data handling practices.

Course maps exist temporarily in browser memory and are embedded in exported Rally PDFs. Maps are intentionally excluded from JSON; reattach them after opening a saved project. PDFs and JSON downloads persist only where the user saves them. Hosting the static application does not add permanent storage. No API keys or environment variables are needed.

## Verification

```sh
npm test
npm run lint
npm run build
```

Tests cover points, exercise minimums, Honor, mandatory orders, split Heeling, Level 3 required elements, Level 5 Figure 8 and combinations, JSON validation, PDF page counts and Letter sizing, and Scent blank alignment/pagination. `lint` performs strict TypeScript checking. PDF test samples are generated in ignored `work/pdfs/`. `npm run format:check` checks source formatting.

The score-sheet engine is extracted from the C-Wags Trial Management reference, rather than a separately designed set of sheets:

- **Rally:** one participant/round per page with a smaller course map, adjacent deduction reminders and two columns of eleven stage-note rows. Original and retry notes have separate space, and temporary course maps are embedded.
- **Obedience 1–5:** the same official PDF assets and participant exporter. A valid finalized class plan generates one page per participant in the judge's performance order, with exercise procedures, official deduction guide, maximum/earned/NQ columns, general NQ conditions, judge notes and signature. Split-Heeling continuation rows are marked Shared and their scoring cells are shaded; no extra points are added. The earlier separate score/reference page design has been removed.
- **Scent:** the existing master-sheet workbook generator is reused. **Download Scent Excel** produces the original styled XLSX with scent-location boxes, Scent 1–4, Fault 1/2, TIME and Pass/Fail columns; paired-round blue shading; blank alignment rows; Letter portrait margins; and 50% print scale. The added PDF preview uses the same styled cell model and merged ranges. PDF uses Helvetica in place of workbook Calibri; the Excel export is the authoritative original format.

The Obedience planner uses the management program's row wording and controls: One Heeling exercise, one score; per-row exercise descriptions and deductions; Mark this section for Figure 8; Combine with next exercise; Rule-locked / Linked block badges; split/remove controls; and the established general NQ and judge setup notes. Level 2 Position Change follows and moves with Call to Heel; its separate controls are disabled as in the reference. Mandatory first/last positions remain pinned. A valid course can be **Finalized for Printing**. Preview Score Sheet produces usable print sheets without a draft banner. Editing a plan returns it to Draft.

Standalone adaptations are limited to supplying event/class/team data without a database, browser-local plan status, **Save Draft** downloading project JSON, and adding PDF preview to the original Scent XLSX layout. There is no server submission or judge-account approval flow. Scent capacities remain 20 dogs for one round and eight dogs for paired rounds.

See `docs/reference-parity.md` for extraction details and verified differences.

## Production and GitHub

`npm run build` creates `dist/`, suitable for a static host. Test locally with `npx vite preview --host 127.0.0.1`. Public asset URLs use Vite's configured base, including logos, PDF templates, and spreadsheet downloads. Set `PAGES_BASE_PATH` for a repository subpath, or pass `npm run build -- --base=/ScoreSheetGenerator/`. The default remains `/` for local development and domain-root deployments. Source `index.html` points to TypeScript and must not be published directly by a branch-only Pages deployment.

- **GitHub + Netlify / Cloudflare Pages:** connect a newly approved repository, build command `npm run build`, output `dist`.
- **GitHub + Vercel:** choose Vite, build `npm run build`, output `dist`.
- **GitHub Pages with automatic builds:** upload the full source contents to the repository root, including `.github/workflows/deploy-pages.yml` and `vitest.config.ts`. In **Settings → Pages → Build and deployment → Source**, choose **GitHub Actions**. The included workflow installs dependencies, runs tests, builds with the repository URL prefix, and deploys `dist/` after each push to `main`. You can also run it manually from Actions. The Pages URL is `https://cwagtracker.github.io/ScoreSheetGenerator/` for the approved repository.
- **GitHub Pages with manual uploads:** use the separately supplied ready-to-publish package, not the source ZIP. Upload its built `docs/` folder into the repository root, preserving `docs/assets/`. In **Settings → Pages**, keep **Deploy from a branch**, choose **main**, and choose **/docs** as the folder. Save and wait for the Pages deployment to succeed. Future source edits require a fresh built package, or switch to the automatic workflow.

This directory has its own Git repository with the approved `Cwagtracker/ScoreSheetGenerator` origin. Earlier Git pushes were rejected for account permissions, and the user uploaded files manually. Never push this app to an unrelated repository. The ready-to-publish package is provided separately from source so a manual branch deployment does not attempt to run unbuilt TypeScript.

## Rules and branding

Independently produced for trial hosts and judges; not an official C-Wags product. Users must verify current official rules and forms at https://c-wags.org. The imported obedience ruleset is September 2020, verified by the source reference on October 16, 2026. That provenance does not guarantee rules are current. This app is a sheet creator; judges record scores on printed sheets.

See `docs/reference-audit.md` for the precise read-only reference and minimal imported modules. The supplied C-Wags logo is retained under the user's existing authorization. Their inclusion grants no new trademark or redistribution rights. No open-source license is asserted for those assets.

Rally sheets are drawn by `src/rally.ts` and use `public/cwags-logo.png` directly. No legacy Rally PDF template is required or distributed.

## Video Obedience review package (2026-12-06)

Use the Video Obedience tab for Levels 1–3. Video Levels 4 and 5 are marked Coming later; the regular Obedience program still supports Levels 1–5. Video courses have separate rules and saved project files.

Choose blank sheets, event details only, or event details and participants. In the participant workflow, class-block spreadsheets use Obedience 1, Obedience 2 and Obedience 3; all blocks are treated as Video classes in this tab. Remove Rally, Scent and higher-level blocks from the existing sample before uploading. Review and finalize each class, then download the selected class or all classes in one PDF. Reordering participants changes the print order. Save the Video project to preserve the complete batch locally.

The automatic requirements overlay checks the required judge position choices, Heeling instructions, Level 3 Heeling element, required exercises and Video-specific sequence locks. Level 2 opens with Heeling/Figure 8, links Call to Heel/Position Change, and ends with Stay/Leave Dog for Leash. Level 3 supports two Heeling sections, optional combinations with one following exercise, and a shared 25-point score.

Each sheet includes timestamp and short/missing-pause spaces, exercise Lost/Net columns, pause and other deductions, final score and the Q/NQ/PASSED (NO SCORE)/UNDETERMINED outcomes. This is a printable judging sheet, not an electronic score calculator or a video uploader.

Rules: [Video Levels 1–2 v6](https://c-wags.org/wp-content/uploads/2020/11/VideoObedienceL1-L2-7-1-2020v6.pdf), [Video Level 3 v1.9.2023](https://c-wags.org/wp-content/uploads/2023/11/Video_Ob_Level_3-4-5_2023.pdf). General video requirements and per-exercise procedure summaries appear in the Video tab and PDF. The official rule documents remain the complete reference.
