import { hostedStaffReady } from '../src/server/hosted-staff.mjs';

// Vercel runs the ignore command before installing dependencies. Zero skips a Git deployment.
const production = process.env.VERCEL_ENV === 'production';
const ready = process.env.STAFF_FIREBASE_PROJECT_ID === 'immortals-3' && hostedStaffReady();
const hold = production && !ready;
if (hold)
  console.log(
    'Production staff release held. Configure the two website identities for immortals-3 and coordinate the Firebase rules cutover. See docs/STAFF_ACCESS.md.',
  );
if (process.argv.includes('--ignore')) process.exit(hold ? 0 : 1);
if (hold) process.exit(1);
