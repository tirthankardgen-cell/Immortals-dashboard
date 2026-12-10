import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  doctorProfile,
  eligible,
  privateDestination,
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
