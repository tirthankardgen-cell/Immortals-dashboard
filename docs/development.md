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
