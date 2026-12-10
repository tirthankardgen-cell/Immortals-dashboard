# Website development log

Append an entry in the same commit as every website repository change, following
AGENTS.md. Include date, time, Asia/Calcutta timezone, author, paths, what changed,
why it was needed, why the decision was chosen, validation/evidence, limitations
and recovery. Preserve previous entries and never record credentials/patient data.
When embedded in Immortals, also update the central project development log.

## 2026-11-17 — Project documentation links and development logging

- **Date/time:** 2026-11-17, 21:11:51 +05:30 (Asia/Calcutta), consolidation start.
- **Author:** Codex, requested by the project owner.
- **Paths:** `README.md`, `AGENTS.md`, `docs/PROJECT_UPGRADE_PLAN.md`,
  `docs/development.md`.
- **What changed:** repaired the parent master-plan links after centralization,
  retained the existing dated standalone website snapshot and pending documentation
  updates, and added mandatory logging guidance and this standalone log.
- **Why needed:** the owner requested an organized project and a traceable entry
  for every agent's future changes.
- **Decision:** keep operational documentation with the independent Git/Vercel
  root, with a standalone log that also feeds the complete project's central log.
  Preserve the Next.js-generated agent block and existing deployment boundaries.
- **Validation:** pending final workspace navigation check; results follow below.
- **Limitations:** documentation changes do not re-certify the live website,
  Firebase rules, Pi devices or field acceptance.
- **Recovery:** Git history and the parent's private dated original-doc backups.

## 2026-11-17 — Completion checks and main publication

- **Date/time:** 2026-11-17, 21:38:41 +05:30 (Asia/Calcutta).
- **Author:** Codex, at the owner's request to finish and sync GitHub main.
- **Paths:** `README.md`, `AGENTS.md`, `docs/PROJECT_UPGRADE_PLAN.md`, this log.
- **What/why:** finalized parent-project links and mandatory logging so agents
  can find the current master and record every change.
- **Decision:** preserve the independent Git/Vercel root and Next.js guidance;
  retain its dated implementation snapshot with repaired links.
- **Validation:** on 17 November, `npm run check` passed via the parent's
  `tools/project/run_checks.ps1`: ESLint, TypeScript, 13 tests and production
  build, exit 0. Final parent workspace check passed: 24 documents, 170 links,
  no errors. `git diff --check` passed. Local evidence is the parent's
  `artifacts/validation/document-organization-2026-11-17-checks.json` and
  `artifacts/logs/document-organization-2026-11-17-checks.log`.
- **Failed operation/resolution:** a Python log append failed before writing;
  applied this entry with a patch. No validation result was lost.
- **Publication:** commit/push these documentation changes to `origin/main`;
  the complete project's central development log records the resulting receipt.
- **Limits:** no runtime/UI, Firebase rules or patient data changed. Local build
  does not establish production, Pi, clinical or field acceptance.
- **Recovery:** pre-change main `2b87ccb`, Git history and the parent's private
  dated original-document backups; revert this documentation change through Git.

## 2026-12-10 — Continuous patient directory, encounter history and PDF

- **Date, time and author** 2026-12-10 21:55:16 +05:30 (Asia/Calcutta, UTC+05:30). Codex, at the project owner's request.
- **Changed paths** `src/components/` (app shell, workspace, directory, record, registration, deletion and shared UI), `src/app/globals.css`, `src/app/layout.tsx`, the former login route and sign-in component, `src/lib/` (Firebase, subscriptions, normalization, registration profile, deletion, preview, traces, assembled history and browser PDF), `public/report-fonts/` including upstream licenses, `package.json` and lockfile, `firestore.rules`, `tests/history.test.ts`, `tests/firestore.rules.test.mjs`, `README.md`, `docs/PATIENT_HISTORY.md` and this log.
- **Change and decision** Replaced the viewport-sized directory and record tabs with document scrolling, retained search/filters/grid view and bounded the directory's measurement reads. Read all patient-specific history, including records missing ordering fields. Grouped observations, explicit care decisions, AI provenance and speaker-labelled transcripts by actual session ID. The same capture model and trace geometry drive the report and the website. Locally bundled Noto faces (Fontsource Noto Sans and Bengali 5.3.1, Devanagari 5.3.2) shape report text. The PDF embeds normalized data for exact Unicode and waveform samples. Client-side generation keeps report contents in the browser. Browser registration collects a mobile number. The sole rules change validates this additional registration field. The owner deferred authentication and image ingestion. The UI and PDF accept already-supplied portrait and visit image references.
- **Local verification** The pinned Node 26 `npm run check` passed ESLint, TypeScript, 18 tests and the Next.js production build. All 10 Firestore emulator rule tests passed against `demo-immortals`. The parent runner checked both roles, including an actual Firestore emulator commit and replay. Browser checks covered a 64-profile fictional fixture set, search for its last patient and switching to grid, 57 captures in one visit, prescription/injury references and portrait, profile-only, one-sensor and speech-only reports. The mobile document measured 390 pixels wide at a 390-pixel viewport. The 57-capture PDF contained all 57 IDs and three embedded image occurrences in 15 pages. Verified a four-page ECG/pulse report and a one-page multilingual transcript by PDF extraction and Poppler rendering. The JSON attachment round-tripped the original transcript and plotted data.
- **Diagnostics and evidence** Old generated Next validators referred to the retired login page after the checkout move. Regenerated the route types and moved the stale private dev cache aside. One dev launch lost its port option through the PowerShell wrapper; relaunched with Node 26, its runtime on PATH and a fresh dev cache. Fixed the directory index's TypeScript result type. Browser checks refreshed references after hot reload and accounted for focused controls in accessibility snapshots. A PDF extractor exposed an absent subscript glyph in the Latin subset; the printed field label now uses SpO2. Some text extractors reorder Hindi pre-base vowels; inspected the rendered text and checked the original Unicode in the embedded record. Sanitized, fictional verification outputs are in the parent workspace's `.work/cache/dashboard-20261210/` and the ignored local Playwright folder.
- **Rules release and recovery** Compared the live pre-release source byte-for-byte after newline normalization with `f58db5c:firestore.rules`. Compiled and deployed only Firestore rules to `immortals-3`, then read back release `732eb07c-7062-47a3-8eff-b463230e0fba` matching the new source (SHA-256 `80598b7bddcd4ce0c711ec1c956897bd11791cd7b443290e06da31da45f1d103`). Previous release `4b8fd81e-ea6b-4cf6-b51c-7395eee944af`. Revert the website release and redeploy the earlier rules together if required. Existing patient documents need no migration. For devices and source checkout recovery, see the central log and move record.
- **Scope and gaps** Status is **Implemented but not fully verified** against field acceptance. Tests used fictional data. Physical Pi integration, clinical acceptance, actual ASR/LLM generation and the owner's future image storage and access designs remain open. Unavailable or cross-origin-blocked image downloads leave a labelled original reference in the PDF.
