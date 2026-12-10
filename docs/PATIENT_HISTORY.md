# Patient history and report contract

The directory scrolls through every matching patient. A patient record has one URL with in-page links to the profile, latest readings, visit history and transcription. Each visit uses its original monitoring-session ID. Records missing that ID appear under “Session unrecorded”. A patient can have a profile alone, a single measurement, speech, care notes, images supplied to the view, or any combination.

## Firestore paths

All paths below are relative to `patients/{patient_id}`. The path's patient ID governs association. Readings, sessions, clinical events and transcripts each retain their own document identity. History queries include older documents without an indexed capture-time field and order the decoded times for display.

| Path | Contents |
| --- | --- |
| Patient document | `patient_id`, `patient_code`, `patient_uuid`, name, age, sex, `created_at`, `age_recorded_at`, optional `mobile_number`, device and existing `profile_details`. The new website form requires a mobile number. Older profiles can omit it. Store it as a string of 7–15 digits with optional leading plus. Other contact information has its own display field. |
| `sessions/{monitoring_session_id}` | Patient/session IDs, device ID, original `started_at`, optional `ended_at`, recording mode. A session can exist without measurements. |
| `monitoring/latest` | Most recent sensor snapshot by original capture time. Non-measurement clinical entries leave it in place. Older gateways can have a note here. The directory checks saved measurements when needed. |
| `readings/{submission_uuid}` | Immutable captures with `reading_id`, patient/session/device IDs, radio session and sequence, original `captured_at` or legacy `timestamp`, `received_at`, `uploaded_at`, source units, sensor states, waveform arrays, and supplied Module 1/3 measurements. |
| `transcripts/{event_uuid}` | Patient/session/device IDs, original `started_at`, optional `ended_at`, gateway receipt and upload times, language, transcription/diarization models, model version, quality, review state, optional original full text and segments. Each segment stores its text, session-scoped speaker ID, start/end offsets in milliseconds and optional quality. Legacy text without offsets is displayed with its time unrecorded. |
| `care_events/{event_uuid}` | Patient/session/device IDs, capture, receipt and upload times, `category`, `text`, optional `recorded_by`, `model`, `model_version`, `review_status`, `language`, `quality` and `source_refs` identifying the evidence. |

The receiver commits the session and event in one Firestore transaction. A retry uses the same document ID and preserves the first receipt/upload metadata. Older gateway `readings` containing Module 2 `note` or `input` text are also displayed. If the canonical event exists, the report includes the note once.

## Clinical entries

Use one event per observation or decision. The allowed `category` values are `checkup`, `recommended`, `not_recommended`, `ai_suggestion`, `treatment_done`, `treatment_not_done`, `summary` and `note`. An explicit decision records what happened. Absence of an event leaves the outcome unknown. The website displays supplied AI suggestions with their model, sources and recorded review state. Model inference and actual treatment decisions occur elsewhere.

For example, a gateway-created synthetic event can contain the following fields in addition to its patient/session/device and timing metadata.

```json
{
  "category": "treatment_not_done",
  "text": "The planned follow-up was deferred.",
  "recorded_by": "Example clinician",
  "review_status": "Reviewed",
  "source_refs": ["example-transcript-event"]
}
```

## Measurements and ECG

Capture details show each supplied sensor field, unit, status and source age/time. A numeric zero is a value. Null or absent measurements remain unavailable. Stored captures keep their capture-time values. Live values expire according to source time. ECG-derived rate, provisional ECG candidate rate and optical pulse rate have distinct labels. Infrared surface temperature and estimated SpO2 retain their measurement labels. The pressure module's raw bench counts are displayed in counts. Weight and height retain their transmitted units and independent observation times.

The ECG and optical plots use the original eight-second window ending at capture, with labelled time and amplitude axes. Each heavy vertical grid interval is 0.2 seconds. The vertical scale follows the supplied signal and unit, including mV at the ADC for ECG. Missing/invalid samples, non-increasing times and acquisition gaps interrupt the trace. A clear marker or disabled ECG yields an empty strip. This is a single acquisition channel with adaptive amplitude scale.

## Images and PDF

The view accepts an existing patient portrait through `profile_details.photo_url` and optional `image_references` on a visit. A reference has `url`, `kind` (for example prescription or injury), optional `caption` and `captured_at`. The UI accepts an HTTPS or same-site image URL. Initials and an empty image section cover missing references. The owner will specify capture, storage and image synchronization separately.

**Download full PDF** builds an A4 report in the browser after all patient sources have loaded. It covers every visit and capture, source values, quality, captured traces, original transcript and care events, including the profile alone. The report embeds available portraits and visit images. If an image cannot be fetched or embedded, the PDF retains its labelled original link. Locally bundled Noto fonts support English, Bengali and Hindi. An embedded `patient-history.json` carries the normalized record with the original Unicode transcript, plotted sample arrays and timestamps. Use the attachment for exact text extraction. Some PDF readers extract a pre-base Hindi vowel in visual order. Expand/collapse and scroll position do not affect the download. A failed or cache-only collection read is shown on screen and must recover before a full export.

## Local verification

Use the project's Node 26 runtime. Run `npm run check` and `npm run test:rules` (Java 21 for the local Firestore emulator). For isolated browser checks, set `NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-immortals` and `NEXT_PUBLIC_FIRESTORE_EMULATOR_PORT=8085` before starting Next.js. The emulator connection uses loopback and a demo project ID. `/?view=preview` and `/patients/DEMO-001?view=preview` use fictional in-memory records. DEMO-005 has one temperature sensor and DEMO-006 has only speech.
