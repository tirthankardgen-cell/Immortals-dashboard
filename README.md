# Immortals patient dashboard

The Immortals patient directory is a continuous, searchable list. Open a patient and use the left panel to switch between **Patient profile**, **Latest readings**, **Visit history** and **Transcription**. The profile shows the patient's mobile number. Visit history groups measurements, ECG and optical waveforms, clinician decisions, AI suggestions, treatment outcomes and available prescription or injury images by visit. Transcription shows the original speaker-labelled text. **Download full PDF** on any view exports the whole record, including capture-time graphs and a machine-readable attachment. See the [patient history and Firestore contract](docs/PATIENT_HISTORY.md).

In the complete Immortals workspace, the
[master project plan](../docs/planning/IMMORTALS_MASTER_PROJECT_DOCUMENT_v2.md) governs the
whole project. The [bundled two-phase document](docs/PROJECT_UPGRADE_PLAN.md)
is a dated website implementation snapshot. The wider master document and Pi
components are distributed separately from this standalone website repository.

## Run locally

Use Node.js **26.x**. The verified Windows runtime is **26.13.1**.

```sh
npm ci
npm run dev
```

Open <http://127.0.0.1:3000>. On this laptop, a verified portable Node runtime is
available inside the ignored `.tools` folder:

```powershell
./scripts/with-node.ps1 npm run dev
```

`/?view=preview` opens a clearly labelled workspace with fictional patient data.
Preview data never writes to Firebase. The normal `/` route reads live cloud
records and shows explicit empty, connection, or access states.

## Verified stack

| Component | Version |
|---|---|
| Next.js | 16.4.6 |
| React / React DOM | 19.3.1 |
| Tailwind CSS / PostCSS plugin | 4.3.5 |
| Firebase web SDK | 13.2.0 |
| Node.js | 26.13.1 locally; 26.x on Vercel |
| TypeScript compiler | 7.0.2 |

Versions were checked directly against the npm registry and official Node/Vercel
sources on 11 November 2026; evidence is in `docs/version-audit.json`.
TypeScript 7 runs alongside the official `@typescript/typescript6` compatibility
API, which the current Next.js ESLint tooling requires. This follows the
[TypeScript migration guidance](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6-0).

Sources: [Next.js](https://registry.npmjs.org/next/latest),
[React](https://registry.npmjs.org/react/latest),
[Tailwind](https://registry.npmjs.org/tailwindcss/latest),
[Firebase](https://registry.npmjs.org/firebase/latest),
[Node releases](https://nodejs.org/dist/index.json), and
[Vercel Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).

## Firebase connection

The supplied `immortals-3` web configuration is built in and can be overridden by
the `NEXT_PUBLIC_FIREBASE_*` variables listed in `.env.example`. These are Firebase
web application identifiers, not Admin SDK credentials. Analytics is wired through
the supplied measurement ID and is disabled unless `NEXT_PUBLIC_ENABLE_ANALYTICS=true`.

The [record contract](docs/PATIENT_HISTORY.md) defines the patient profile, sessions, measurements, field-level quality, transcripts, clinical decisions and image display inputs. Receipt/upload times remain separate from the original capture. The gateway owns clinical writes and uses its own Admin SDK credentials.

## Patient registration and access

The dashboard opens directly to the patient directory. New registrations collect name, age, sex, mobile number and the patient creator's name. The website uses India registration dates, registrar `57454201` and an atomic daily counter. Each vitals capture shows its own recording operator and recorded GPS location where available. Older and partial records can omit these fields.

On **Patient profile**, choose **Edit patient details** to correct demographics, contact details, ward, bed, clinician or notes. Each save records the editing operator and changed fields in visit history. Use **Add patient photo** for a portrait and **Add visit image** in visit history for a prescription or injury. Images and operator attribution appear in the full PDF. Fictional preview records are read-only.

The current workspace allows visitors to view, register, edit profile details, upload images and confirm patient deletion without signing in. Operator names are entered by the person recording the action. Measurements and clinical entries come from the receiver. Firestore and Storage rules deploy independently of Vercel.

```sh
npx firebase-tools@15.35.0 deploy --only firestore:rules,storage --project immortals-3
```

The default Firebase Storage bucket is `immortals-3.firebasestorage.app` in `asia-south1`. Its [CORS configuration](storage.cors.json) permits the deployed dashboard origin to fetch images for PDF embedding. The Firebase Storage service agent uses `roles/firebaserules.firestoreServiceAgent` to check the patient document before uploads. The [record contract](docs/PATIENT_HISTORY.md) covers storage paths, deletion and emulator setup.

## Titles and sharing previews

Each page includes a title, description, canonical URL, Open Graph tags for
WhatsApp/Facebook/LinkedIn, and a Twitter large-image card. The shared branded
image is `public/social-preview.png` (1200×630), with PNG favicon, home-screen
icons, an Apple touch icon, a manifest, theme color, and WebSite structured data.
Patient names and measurements are not embedded in sharing images.

Regenerate the brand assets with the installed Next.js/Sharp dependencies:

```sh
node scripts/generate-brand-assets.mjs
```

## Vercel and GitHub

Repository: <https://github.com/tirthankardgen-cell/Immortals-dashboard>.
Production: <https://immortals-dashboard.vercel.app>.
Fictional preview: <https://immortals-dashboard.vercel.app/?view=preview>.
The repository root is the contents of this `Immortals-dashboard` folder, so the Vercel Root
Directory is the repository root. The linked project is `immortals-dashboard`
under `tirthankar-s`. `vercel.json` selects Next.js; `package.json` selects Node 26.x.

Configure all variables from `.env.example` in production, preview, and development,
then deploy:

```sh
npx vercel@65.14.0 --prod
```

Firebase web configuration is set for all three Vercel environments. The
production website is public; Firebase rules control patient access. Vercel
preview deployments retain Vercel Authentication protection.

No additional Express server, Python runtime, or Pi connection is needed by this
website. Next.js runs its Node server/API on Vercel. `/api/health` exposes only
application status, Node version, and Firebase project ID.

## Validation

```sh
npm run check
```

This runs ESLint, strict TypeScript checking, meaningful Node tests for patient
association/freshness/signal distinctions/waveform gaps, and a production build.
Browser QA covers the continuous directory, search, the grid view, patient section navigation, complete and partial records, report downloads, and responsive layouts. In the complete workspace, retained browser captures
are grouped under `../artifacts/screenshots/website/playwright` and browser session
logs under `../artifacts/browser/website-session`. New standalone captures can use
the ignored `output/playwright` folder. Deployment credentials, `.env.local`,
cached tools, logs, and backups are excluded from Git.
