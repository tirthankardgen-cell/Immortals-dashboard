# Staff accounts and clinical access

## Create and approve a doctor profile

1. Sign in as a super admin. Open **Staff and access → Clinics and devices** and register the clinic or camp.
2. Choose **Invite doctor or staff**, enter the doctor's work email, select **Doctor** and assign one or more sites. Deliver the one-time link privately. It expires after seven days. Reissuing an invitation replaces the previous link.
3. The doctor opens the link, creates a sign-in or chooses **Use my existing sign-in**, verifies the work email and enrolls a phone for MFA. After verifying the second factor, enter full name, specialty, registration number and registration authority. The doctor can edit these details under **My doctor profile**.
4. The admin checks the clinician's credentials, opens the pending staff profile, selects **Active**, and records the verification reference. A change to professional details returns the profile to review.
5. Under **Patient access**, enter the patient ID, site, eligible doctor or site care group, permitted sections and visits, consent reference and expiry. Confirm historical visit-to-site associations against source evidence. Grant full-history export only when the consent permits it. The doctor can search all eligible patients at their granted sites. The next private request enforces approval changes and revocations.

Device operators use **Intake and devices** to register a patient, correct name, age, sex or mobile, attach a portrait or visit image, and see assigned-device status. The signed-in staff UID accompanies each web change. Device operators can work locally on Module 2 while the website is unavailable. A super admin manages memberships and grants. Clinical record review requires an approved doctor account.

## Firebase records

| Path | Purpose |
| --- | --- |
| `staff/{uid}` | Work email, name, role, profile status, site IDs, professional details, revision and verification. |
| `staff_setup/first_admin`, `staff_emails/{digest}`, `staff_invitations/{digest}` | Controlled bootstrap, unique email membership and expiring invitations. Invitation tokens are hashed at rest. |
| `staff_sessions/{digest}` | Issued and expiry times for a revocable eight-hour Firebase session. Sign-out removes its server entry. |
| `sites/{id}`, `devices/{id}` | Site names, device assignments and retirement. The operator sees a confirmed source state with its timestamp, or **Unknown**. |
| `patient_grants/{id}` | Patient, site, individual or site group, sections, visit scope, export permission, authority reference, approver, start, expiry and revocation. |
| `patient_scopes/{id}`, `patient_scopes/{id}/visits/{sessionId}` | Verified site membership for intake and clinical visits. Conflicting or absent provenance holds the affected data for review. |
| `intake_requests/{requestId}`, `registration_counters/{prefix}` | Retry identity and atomic registration sequence. Corrections preserve the original registration and create a change event. |
| `staff_audit/{eventId}` | Server timestamp, actor, action, subject reference and outcome. The application appends access and change events. |

The public demo reads bundled fixtures. The private application verifies the Firebase session and current staff document on every request. Clinical responses and original images use private, no-store responses. The PDF endpoint rechecks the entire record and logs the release before serving the report inputs. Unknown-site encounters and legacy external media await verified mapping or migration. Permanent deletion awaits the owner's retention and gateway-replay policy. [Patient record and PDF contract](PATIENT_HISTORY.md)

## Local staff workflow

Use Node 26 and Java 21. From the standalone checkout, start all three emulators with a fictional project ID.

```sh
npx firebase-tools@15.35.0 emulators:start --project demo-immortals --only auth,firestore,storage
```

Set the following values in a local shell or ignored environment file for the Next.js process. Supply the same server environment to the bootstrap command. Use the Auth emulator's local email-verification and SMS messages when testing.

```dotenv
NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-immortals
NEXT_PUBLIC_FIREBASE_API_KEY=fictional
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=demo-immortals.firebaseapp.com
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=demo-immortals.appspot.com
NEXT_PUBLIC_AUTH_EMULATOR_HOST=127.0.0.1:9099
STAFF_FIREBASE_PROJECT_ID=demo-immortals
STAFF_STORAGE_BUCKET=demo-immortals.appspot.com
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
FIRESTORE_EMULATOR_HOST=127.0.0.1:8085
FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9199
```

Run `npm run dev`. Issue the first invitation from an administrator's terminal. Node can load the same local env file for this standalone script.

```sh
node --env-file=.env.local scripts/bootstrap-staff.ts administrator@example.invalid http://127.0.0.1:3000 demo-immortals
```

Use a designated work email and the exact HTTPS website origin for a hosted pilot. The first-admin registration is locked to the originally designated email. Once that account is active, invite other users from the admin workspace. **Forgot password?** sends a Firebase recovery email. An administrator must verify identity and follow the pilot's recovery policy for a lost second factor.

## Hosted pilot and cutover

- Use a separate Firebase staging project with fictional clinical data. Configure email/password sign-in and SMS MFA in Firebase Authentication with Identity Platform, authorized website domains and permitted SMS regions. Vercel previews require their own staging web configuration.
- Configure matching `NEXT_PUBLIC_FIREBASE_*`, `STAFF_FIREBASE_PROJECT_ID` and `STAFF_STORAGE_BUCKET`. Set the private `STAFF_IDENTITY_CREDENTIALS` and `STAFF_RECORDS_CREDENTIALS` JSON values in the host secret store. Use distinct website service accounts within the target project. The identity account needs to validate Firebase users, check revocation and create session cookies. The records account needs Firestore access plus object read, create and delete capabilities on the designated bucket. The receiver continues to use its own service identity.
- Add a bucket lifecycle **Delete** action with minimum object age one day and prefix `staff-intake-parts/`. Merge this rule with existing lifecycle settings. Completed uploads remove their temporary part immediately. The lifecycle handles interrupted larger uploads. Firestore TTL can clean expired `staff_sessions` using `expiresAt`.
- Run `npm run check` and `npm run test:rules`. Exercise invitation, email and phone verification, pending approval, two sites, revocation, original-media access, an exported report and operator intake in staging. Verify receiver write/replay and original transfer on the intended gateway.
- Before moving real staff, designate the first admin, confirm clinical verification and consent authority, recovery and retention, and back up membership and scope metadata. Review existing sites and visit mappings. Retire existing Storage download tokens and review external image references through the approved migration process.
- Release the staff application together with its closed Firestore and Storage rules. A Git push publishes source. Vercel holds the production staff build until matching website identities are configured. In the target project's release window deploy `firebase deploy --project PROJECT_ID --only firestore:rules,storage`, confirm both published rulesets and verify denied browser access and continued gateway writes. Use a compatible private build or a closed maintenance service during recovery.
