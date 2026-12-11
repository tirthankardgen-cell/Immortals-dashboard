import { getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, inMemoryPersistence, setPersistence } from 'firebase/auth';
import { firebaseConfig } from './firebase';
let prepared: ReturnType<typeof initialize> | undefined;
async function initialize(tenantId: string | null) {
  const app =
    getApps().find((a) => a.name === 'immortals-staff-login') ||
    initializeApp(firebaseConfig, 'immortals-staff-login');
  const auth = getAuth(app);
  auth.tenantId = tenantId;
  const host = process.env.NEXT_PUBLIC_AUTH_EMULATOR_HOST;
  if (host && app.options.projectId?.startsWith('demo-'))
    connectAuthEmulator(auth, 'http://' + host, { disableWarnings: true });
  await setPersistence(auth, inMemoryPersistence);
  return auth;
}
export const loginAuth = (tenantId: string | null) => (prepared ??= initialize(tenantId));
