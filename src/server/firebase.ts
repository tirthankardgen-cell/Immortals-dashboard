import { cert, getApps, initializeApp, type AppOptions, type ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { reject } from '../lib/staff.ts';
import { hostedStaffReady } from './hosted-staff.mjs';

export function projectId() {
  const id = process.env.STAFF_FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!id) reject(503, 'setup', 'The staff service is awaiting configuration.');
  const hosts = [
    process.env.FIREBASE_AUTH_EMULATOR_HOST,
    process.env.FIRESTORE_EMULATOR_HOST,
    process.env.FIREBASE_STORAGE_EMULATOR_HOST || process.env.STORAGE_EMULATOR_HOST,
  ];
  if (hosts.some(Boolean) || id.startsWith('demo-')) {
    if (
      process.env.VERCEL ||
      !id.startsWith('demo-') ||
      !hosts.every((h) => h && /^(?:http:\/\/)?(?:localhost|127\.0\.0\.1):\d+$/.test(h))
    ) {
      reject(503, 'setup', 'The local staff service requires all three Firebase emulators.');
    }
  }
  if (!id.startsWith('demo-') && !hostedStaffReady())
    reject(503, 'setup', 'The staff service configuration is unavailable.');
  return id;
}
export function staffSignInAvailable() {
  try {
    const id = projectId();
    if (id !== process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) return false;
    if (id.startsWith('demo-')) return true;
    return hostedStaffReady();
  } catch {
    return false;
  }
}
function app(purpose: 'identity' | 'records') {
  const id = projectId(),
    name = 'immortals-staff-' + purpose;
  const existing = getApps().find((a) => a.name === name);
  if (existing) return existing;
  const raw =
    purpose === 'identity'
      ? process.env.STAFF_IDENTITY_CREDENTIALS
      : process.env.STAFF_RECORDS_CREDENTIALS;
  const options: AppOptions = {
    projectId: id,
    storageBucket:
      process.env.STAFF_STORAGE_BUCKET ||
      process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
      id + '.firebasestorage.app',
  };
  if (raw) {
    const account = JSON.parse(raw) as ServiceAccount & { project_id?: string };
    if ((account.projectId || account.project_id) !== id)
      reject(503, 'setup', 'The staff identity belongs to a different project.');
    options.credential = cert(account);
  } else if (!id.startsWith('demo-'))
    reject(503, 'setup', 'The staff service is awaiting configuration.');
  return initializeApp(options, name);
}
export function staffAuth() {
  const auth = getAuth(app('identity'));
  const tenant = process.env.STAFF_AUTH_TENANT_ID;
  return tenant ? auth.tenantManager().authForTenant(tenant) : auth;
}
export const db = () => getFirestore(app('records'), process.env.STAFF_FIRESTORE_DATABASE_ID || '(default)');
export const bucket = () => getStorage(app('records')).bucket();
