import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hostedStaffReady } from '../src/server/hosted-staff.mjs';
import {
  doctorProfile,
  eligible,
  privateDestination,
  portalNames,
  signInPortal,
  visitPermission,
  type Grant,
  type Staff,
} from '../src/lib/staff.ts';
const staff: Staff = {
  uid: 'doc',
  role: 'doctor',
  status: 'active',
  sites: ['a'],
  email: 'test@example.invalid',
  name: 'Doctor',
  registration: 'REG',
  council: 'Council',
  specialty: 'General practice',
  revision: 1,
};
test('hosted previews require their own database, bucket, auth tenant and service accounts', () => {
  const project = 'immortals-3';
  function configuration(staging: boolean) {
    const account = (purpose: string) => JSON.stringify({
      project_id: project, private_key: 'fixture',
      client_email: `immortals-web-${staging ? 'stage' : 'prod'}-${purpose}@${project}.iam.gserviceaccount.com`,
    });
    return {
      VERCEL_ENV: staging ? 'preview' : 'production', NEXT_PUBLIC_FIREBASE_PROJECT_ID: project,
      STAFF_FIREBASE_PROJECT_ID: project, STAFF_FIRESTORE_DATABASE_ID: staging ? 'staff-staging' : '(default)',
      STAFF_STORAGE_BUCKET: staging ? project + '-staff-staging' : project + '.firebasestorage.app',
      STAFF_AUTH_TENANT_ID: staging ? 'staff-staging-fixture' : '',
      STAFF_IDENTITY_CREDENTIALS: account('auth'), STAFF_RECORDS_CREDENTIALS: account('records'),
    };
  }
  const prod = configuration(false), preview = configuration(true);
  assert.ok(hostedStaffReady(prod));
  assert.ok(hostedStaffReady(preview));
  for (const key of ['VERCEL_ENV', 'STAFF_FIRESTORE_DATABASE_ID', 'STAFF_STORAGE_BUCKET',
    'STAFF_AUTH_TENANT_ID', 'STAFF_IDENTITY_CREDENTIALS', 'STAFF_RECORDS_CREDENTIALS'] as const) {
    assert.equal(hostedStaffReady({ ...preview, [key]: prod[key] }), false, key);
    assert.equal(hostedStaffReady({ ...prod, [key]: preview[key] }), false, key);
  }
});
const grant: Grant = {
  id: 'g',
  site: 'a',
  patient: 'p',
  target: 'site:a',
  sections: ['readings'],
  visits: ['one'],
  allVisits: false,
  export: false,
  revoked: false,
  starts: 100,
  expires: 200,
  reference: 'authorization',
};
test('doctor profile has distinct, bounded professional fields', () => {
  assert.throws(() => doctorProfile({ name: 'Clinician' }, 'doctor'));
  assert.equal(doctorProfile(staff, 'doctor').registration, 'REG');
});
test('site and personal grants require current membership, time and consent', () => {
  assert.ok(eligible(grant, staff, 199));
  assert.ok(eligible({ ...grant, target: 'staff:doc' }, staff, 150));
  for (const g of [
    { ...grant, site: 'b' },
    { ...grant, revoked: true },
    { ...grant, target: 'staff:other' },
    { ...grant, expires: 149 },
  ])
    assert.equal(eligible(g, staff, 150), false);
  for (const role of ['device_operator', 'super_admin'] as const)
    assert.equal(eligible(grant, { ...staff, role }, 150), false);
  assert.equal(eligible(grant, { ...staff, status: 'pending' }, 150), false);
});
test('a limited visit grant holds unscoped, other-site and unauthorized record types', () => {
  assert.ok(visitPermission([grant], 'a', 'one', 'readings'));
  for (const site of ['b', undefined])
    assert.equal(visitPermission([grant], site, 'one', 'readings'), false);
  assert.equal(visitPermission([grant], 'a', 'two', 'readings'), false);
  assert.equal(visitPermission([grant], 'a', 'one', 'images'), false);
  assert.equal(visitPermission([grant], 'a', 'one', 'readings', true), false);
});
test('portal names follow the selected membership or the requested workspace', () => {
  assert.equal(portalNames[signInPortal(null, '/dashboard/admin')], 'AMAR Command');
  assert.equal(portalNames[signInPortal(null, '/dashboard/operations')], 'AMAR Centre');
  assert.equal(portalNames[signInPortal(null, '/dashboard/patients')], 'AMAR Clinical');
  assert.equal(signInPortal('doctor', '/dashboard/admin'), 'doctor');
});
test('sign-in destinations retain only private workspace routes', () => {
  assert.equal(
    privateDestination('/dashboard/patients/one?section=history'),
    '/dashboard/patients/one?section=history',
  );
  for (const dest of [
    '//elsewhere.example/dashboard',
    '/login',
    'https://elsewhere.example/',
    '/dashboard/../about',
    '/dashboardish',
  ])
    assert.equal(privateDestination(dest), '/dashboard');
});
