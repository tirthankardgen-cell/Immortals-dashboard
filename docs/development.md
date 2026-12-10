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

## 2026-12-10 — Patient navigation, attributed corrections, GPS and stored images

- **Date, time and author** 2026-12-10 23:32:59 +05:30 (Asia/Calcutta, UTC+05:30). Codex.
- **Changed paths** `src/components/{app-shell,patient-navigation,patient-detail,new-patient,delete-patient,edit-patient,patient-image-upload}.tsx`, `src/app/globals.css`, `src/lib/{model,patient-profile,patient-edit,patient-deletion,patient-history,patient-images,patient-pdf,preview,use-patient-images,use-patients}.ts`, both rules files, `storage.cors.json`, `firebase.json`, `package.json`, `tests/{history.test.ts,firestore.rules.test.mjs}`, `README.md`, `docs/PATIENT_HISTORY.md` and this log.
- **Navigation** The owner requested one continuous directory and four distinct patient views. Replaced breadcrumbs and fragment scrolling with left-panel links, a mobile disclosure and Back to directory below the logo. Old section URLs open the corresponding view. The full export reads all sources independently of the selected view.
- **Data and rationale** Website registration records the creator. Recordings, clinical entries, image uploads and profile corrections can have independent operators. A transaction writes only changed profile fields and their attributed change event. This preserves concurrent edits, the original registration used by the receiver and every clinical capture. GPS uses each capture's device fix, coordinates and timing. Browser and receiver images share a patient-scoped Storage folder. A single Storage write commits image bytes and metadata. Confirmed deletion closes image uploads and clears active Storage and Firestore records.
- **Checks** Windows, Node 26.13.1. ESLint, TypeScript, 19 model tests and production build passed. All 12 Firestore/Storage emulator cases passed with Java 21, including field conflicts, creator protection, upload scoping and deletion. Playwright exercised desktop and 390-pixel navigation, the continuous directory, direct and legacy links, browser Back, mobile dismissal and a speech-only patient. A local Firebase fixture covered registration, editing, reload/search, photos, a visit image and a download from Transcription. The two-page PDF contained both images, GPS, transcript and all five fixture operator roles in its document/JSON. Evidence is in the ignored `output/playwright/patient-navigation/` and parent `.work/cache/dashboard-20261210/`.
- **Cloud release** Provisioned `immortals-3.firebasestorage.app` in `asia-south1` alongside Firestore. Enabled the Firebase Storage API and its service agent's cross-service Firestore rule role. Set bucket CORS for the production Vercel origin. Verified live Firestore ruleset `0c26cd45-66ab-4e17-a624-4d37c7a5ce5d` and Storage ruleset `3e75a5d6-982e-469c-87ab-cc4970da0114` against the committed source. A disposable fictional cloud record passed profile editing, image upload, byte-for-byte download with the website origin, and active-object/profile deletion. The bucket's provider soft-delete period is seven days.
- **Diagnostics** The initial Storage folder list was denied. Matched the recursive listing path and reran deletion. The live media download initially lacked the origin header. Applied the bucket CORS file and repeated the upload, fetch and cleanup. Corrected the mobile menu button width, preview connection label, text encoding and a React compiler callback-dependency check. Browser QA selected the visit by its accessible combobox role after an exact label lookup timed out.
- **Limits and recovery** Production device capture and clinical field acceptance remain **Implemented but not fully verified**. Operators are self-reported under the owner's current public access design. Revert to website `6f5b23c` and Firestore rules release `732eb07c-7062-47a3-8eff-b463230e0fba` for the previous dashboard. This was the first Storage rules release. Restrict new uploads if rolling back, retain stored originals and restore bucket CORS from the saved pre-release snapshot if needed.

### Production verification of the patient record views

- **Date, time and author** 2026-12-10 23:46:22 +05:30 (Asia/Calcutta, UTC+05:30), Codex.
- **Publication** GitHub main received feature commit `1a938dbeb611a791054813d06d2a987a99e4363c`. GitHub confirmed its successful [Vercel deployment](https://vercel.com/tirthankar-s/immortals-dashboard/9edZu7vFhb6ium8id4HJnTYRfzqB). The public health endpoint identified the expected `immortals-3` Firebase project.
- **Production behavior** Playwright opened the public fictional workspace on desktop and at 390 pixels. All eight directory records were present. On a patient, the panel displayed the return link and four individual views. Verified two different vitals operators, a separate creator and transcription operator, captured GPS and fix time, the ECG strip, care decisions, and browser Back. The single-sensor record displayed its temperature and the speech-only record opened and exported with zero measurements.
- **Reports** Downloaded the complete report from Transcription in both browsers. The four-page report included two visits, the six care categories, both measurement operators and their original ECG samples, GPS and the original transcript. The speech-only report fit on one page. Checked the embedded JSON, extracted text and all rendered pages. A separate synthetic Firebase fixture PDF contained two embedded images. Local evidence is in `output/playwright/patient-navigation/`.
- **Path, reason and recovery** This entry updates `docs/development.md` with the requested deployment verification. The parent log records the matching gitlink, device changes and coverage limits. Rollback of the feature and Firebase rules is documented above. The preceding feature commit recovers the website state before this documentation entry.

## 2026-12-11 — Invited doctor profiles and role-based staff dashboard

- **Date, time and author** 2026-12-11 03:09:46 +05:30 (Asia/Calcutta, UTC+05:30). Codex, at the project owner's request.
- **Paths** `src/app` public pages, demo, legacy patient redirects, dashboard and staff API routes, `src/components` public site, staff forms and patient workspace, `src/server`, `src/lib` staff, clinical, Firebase and patient data access, `public/screening-station.png`, `scripts/bootstrap-staff.ts`, `scripts/staff-release.mjs`, the Firebase and Next/Vercel configs, both rules files, package manifests, `.env.example`, tests, `README.md`, `docs/STAFF_ACCESS.md`, `docs/PATIENT_HISTORY.md` and this log. The public product image comes from the project's Module 2 touchscreen gallery.
- **Change and reason** Implemented the owner's website architecture. A super admin can invite staff, manage clinics and devices, review a doctor's specialty and registration, approve or disable membership, and issue or revoke consent-based grants. Verified email and SMS MFA establish an expiring server session for doctors and administrators. An invited doctor creates and edits a professional profile. Changes to professional details require review again. Operator intake and media use the signed-in actor while retaining offline capture attribution. The fictional demo uses bundled data. Live site and visit grants govern directory results, partial records, originals and full-history report releases. Retired the previous browser data access and public deletion action.
- **Decisions** Implemented SMS MFA for the pilot, individual and site-group grants, explicit site mapping for older encounters, and separate website identity and records accounts. The directory assembles successive authorized pages on one screen. Larger originals travel in two authenticated requests to fit the host limit and are verified and reassembled in Storage. Production builds require provisioned website accounts for the production Firebase project so a source push can precede a coordinated clinical cutover.
- **Local verification** Windows, Node 26.13.1 and Java 21. `npm run check` passed lint, TypeScript, 23 tests and the production build. `npm run test:rules` passed six Auth/Firestore/Storage integration cases in `demo-immortals`. They cover direct access denial, verified invitations and MFA, clinical approval, registration retries, attributed changes, multiple sites, release/revocation, conflicting visit provenance, and a retried large image rebuilt byte-for-byte. Local build-preflight checks covered missing production credentials, distinct fixture identities, and a preview.
- **Browser and report** Playwright exercised a desktop admin invitation and a 390-pixel doctor session, verified email and both phone steps, submitted a professional profile, confirmed a pending doctor could not read patients, approved the doctor, granted site access, downloaded the speech-only report and verified denial after revocation. Six public routes and a preserved private section bookmark passed. Poppler rendered the one-page fictional PDF and the embedded JSON and transcript were checked. Local evidence is in the ignored `output/playwright/staff-pilot/`.
- **Diagnostics** A stale Turbopack dev cache retained a CSS module-loading error after a Node runtime switch. Started with the pinned runtime on PATH and moved the isolated cache outside the TypeScript checkout after its generated validators affected typecheck. A browser submission exposed the difference between the forwarded request URL and the browser's Host authority on loopback. Corrected the same-origin check and reran the form. Refreshed the browser after the development reload and selected the clinic combobox by its accessible role. The final checks passed.
- **Release and recovery** Github main is the source publication target. The production health endpoint responded and both live Firebase rulesets matched the preceding release. Live staff activation is pending a separate staging project, Vercel sign-in and secrets, an owner-designated first administrator, policy decisions, verified clinical scopes and receiver acceptance. The Vercel CLI reported an invalid sign-in token. No production clinical records, staff accounts or Firebase rules were changed. To recover the preceding source, revert this change to website `b0c7330`. After a future private cutover, use a compatible private build or a closed maintenance page and retain the restrictive rules.
- **Final documentation check** Removed a trailing blank line flagged by Git. The project checker passed for eight components, 41 documents and 319 local links.
