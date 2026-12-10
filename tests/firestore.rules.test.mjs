import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc, writeBatch, setLogLevel } from 'firebase/firestore';
import { registerPatient } from '../src/lib/patient-registration.ts';
import { createPatientProfile, registrationPrefix } from '../src/lib/patient-profile.ts';
import { deletePatient } from '../src/lib/patient-deletion.ts';
import { editableProfile, savePatientDetails } from '../src/lib/patient-edit.ts';
import { normalizePatient } from '../src/lib/model.ts';
import { loadPatientImages, uploadPatientImage } from '../src/lib/patient-images.ts';
import { list, ref, uploadBytes } from 'firebase/storage';

setLogLevel('silent');

let environment;
before(async () => {
  environment = await initializeTestEnvironment({projectId:'demo-immortals', firestore:{host:'127.0.0.1',port:8085,rules:readFileSync(new URL('../firestore.rules',import.meta.url),'utf8')},storage:{host:'127.0.0.1',port:9199,rules:readFileSync(new URL('../storage.rules',import.meta.url),'utf8')}});
});
after(async () => { await environment?.cleanup(); });
beforeEach(async () => {
  await environment.clearFirestore();
  await environment.clearStorage();
  await environment.withSecurityRulesDisabled(async context => {
    const db=context.firestore();
    await setDoc(doc(db,'patients/PAT-A'),{patient_id:'PAT-A',name:'Rule test'});
    await setDoc(doc(db,'patients/PAT-A/monitoring/latest'),{patient_id:'PAT-A'});
    await setDoc(doc(db,'patients/PAT-A/readings/one'),{patient_id:'PAT-A'});
    await setDoc(doc(db,'patients/PAT-A/transcripts/one'),{patient_id:'PAT-A'});
    await setDoc(doc(db,'patients/PAT-A/care_events/one'),{patient_id:'PAT-A',category:'treatment_not_done',text:'Fixture'});
    await setDoc(doc(db,'dashboard_access/viewer@example.com'),{enabled:true});
    await setDoc(doc(db,'dashboard_access/disabled@example.com'),{enabled:false});
  });
});

test('profile corrections merge independent fields and preserve the creator, acquisition profile and clinical records', async () => {
  const db = environment.unauthenticatedContext().firestore();
  const p = await registerPatient({name:'Source name', age:34, sex:'Other', created_by:'Registration operator'}, db);
  const target = doc(db, 'patients', p.patient_id);
  const original = editableProfile(normalizePatient(p.patient_id, p));
  await savePatientDetails(p.patient_id, original, {...original, name:'Corrected name'}, 'Operator A', db);
  await savePatientDetails(p.patient_id, original, {...original, mobile_number:'+1 (202) 555-0131'}, 'Operator B', db);
  await assert.rejects(savePatientDetails(p.patient_id, original, {...original, name:'Stale edit'}, 'Operator C', db), /changed while/);
  const raw = (await getDoc(target)).data(), displayed = normalizePatient(p.patient_id, raw);
  assert.deepEqual([raw.name, displayed.name, displayed.mobile, displayed.createdBy, displayed.editedBy],
    ['Source name', 'Corrected name', '+12025550131', 'Registration operator', 'Operator B']);
  assert.ok(displayed.editedAt);
  const changes = (await getDocs(collection(target, 'profile_changes'))).docs.map(e => e.data());
  assert.deepEqual(changes.map(e => e.operator).sort(), ['Operator A', 'Operator B']);
  await assertFails(setDoc(doc(target, 'profile_changes', 'forged'), {operator:'Other', fields:['name']}));
  await assertFails(updateDoc(target, {created_by:'Replacement'}));
  await assertFails(updateDoc(target, {'profile_edits.photo_url':'https://example.test/invalid'}));
});

test('image uploads are patient-scoped, preserve operator and visit metadata, and are removed with the patient', async () => {
  const context = environment.unauthenticatedContext(), db = context.firestore(), storage = context.storage();
  const image = new Blob([new Uint8Array([137,80,78,71])], {type:'image/png'});
  const input = {kind:'injury',sessionId:'visit-one',caption:'Fixture',at:'',operator:'Image operator'};
  await uploadPatientImage('PAT-A', crypto.randomUUID(), image, input, storage);
  await uploadPatientImage('PAT-A', '', image, {...input, kind:'portrait',sessionId:null}, storage);
  const saved = await loadPatientImages('PAT-A', storage);
  assert.equal(saved.length, 2);
  assert.equal(saved.find(i => i.kind === 'injury').sessionId, 'visit-one');
  assert.ok(saved.every(i => i.operator === 'Image operator' && i.patientId === 'PAT-A'));
  await assertFails(uploadPatientImage('MISSING', crypto.randomUUID(), image, input, storage));
  await assertFails(uploadBytes(ref(storage,'patients/PAT-A/images/portrait'),new Uint8Array([1]),{contentType:'text/html'}));
  await assertFails(list(ref(storage,'patients')));
  await deletePatient('PAT-A', db, storage);
  assert.equal((await loadPatientImages('PAT-A',storage)).length, 0);
});
const viewer=(email,claims={})=>environment.authenticatedContext(email,{email,email_verified:true,...claims}).firestore();
test('anonymous visitors can list patients and read profiles and records',async()=>{
  const db=environment.unauthenticatedContext().firestore();
  await assertSucceeds(getDocs(collection(db,'patients')));
  for(const record of ['patients/PAT-A','patients/PAT-A/monitoring/latest','patients/PAT-A/readings/one','patients/PAT-A/transcripts/one','patients/PAT-A/care_events/one'])
    await assertSucceeds(getDoc(doc(db,record)));
});
test('anonymous visitors can query patient histories and transcripts',async()=>{
  const db=environment.unauthenticatedContext().firestore();
  for(const records of ['patients/PAT-A/monitoring','patients/PAT-A/readings','patients/PAT-A/transcripts','patients/PAT-A/care_events'])
    await assertSucceeds(getDocs(collection(db,records)));
});
test('public viewing does not depend on verification, claims or an access entry',async()=>{
  for(const db of [viewer('viewer@example.com',{email_verified:false}),viewer('unlisted@example.com'),viewer('disabled@example.com')])
    await assertSucceeds(getDoc(doc(db,'patients/PAT-A')));
});
test('clients cannot create malformed profiles or modify existing records',async()=>{
  for(const db of [environment.unauthenticatedContext().firestore(),viewer('viewer@example.com'),viewer('admin@example.com',{admin:true})]) {
    await assertFails(setDoc(doc(db,'patients/PAT-B'),{name:'Write attempt'}));
    for(const record of ['patients/PAT-A','patients/PAT-A/monitoring/latest','patients/PAT-A/readings/one','patients/PAT-A/transcripts/one','patients/PAT-A/care_events/one','dashboard_access/viewer@example.com']) {
      await assertFails(setDoc(doc(db,record),{enabled:true}));
      await assertFails(updateDoc(doc(db,record),{enabled:true}));
      if(record.startsWith('dashboard_access/')) await assertFails(deleteDoc(doc(db,record)));
    }
  }
});
test('anonymous registration atomically saves a sender-compatible profile and counter',async()=>{
  const db=environment.unauthenticatedContext().firestore(), now=new Date('2026-11-11T18:30:00Z');
  const patient=await registerPatient({name:'New patient',age:0,sex:'Prefer not to say',mobile_number:'+1 (202) 555-0143'},db,now);
  if((await getDoc(doc(db,'patients',patient.patient_id))).data().mobile_number !== '+12025550143') throw Error('Mobile number lost');
  if(patient.patient_id!=='IMM-20261112-57454201-00001') throw new Error('Unexpected patient code');
  const saved=await getDoc(doc(db,'patients',patient.patient_id));
  if(saved.data().patient_code!==patient.patient_id || saved.data().name!=='New patient') throw new Error('Profile was not saved');
  const counter=await getDoc(doc(db,'registration_counters',registrationPrefix(now)));
  if(counter.data().value!==1) throw new Error('Counter was not saved');
  await assertFails(updateDoc(saved.ref,{name:'Altered patient'}));
  await assertSucceeds(deleteDoc(saved.ref));
});
test('simultaneous registrations allocate distinct persistent daily sequences',async()=>{
  const db=environment.unauthenticatedContext().firestore(), now=new Date('2026-11-11T18:30:00Z');
  const patients=await Promise.all(Array.from({length:3},()=>registerPatient({name:'Duplicate name',age:30,sex:'Male'},db,now)));
  if(new Set(patients.map(patient=>patient.patient_id)).size!==3) throw new Error('Patient IDs collided');
  const next=await registerPatient({name:'Next patient',age:30,sex:'Male'},db,now);
  if(!next.patient_id.endsWith('-00004')) throw new Error('Counter did not persist');
});
test('profile and counter writes cannot be separated or forge measurements',async()=>{
  const db=environment.unauthenticatedContext().firestore(), now=new Date('2026-11-11T18:30:00Z');
  const profile=createPatientProfile({name:'Patient',age:30,sex:'Male'},1,now);
  await assertFails(setDoc(doc(db,'patients',profile.patient_id),profile));
  await assertFails(setDoc(doc(db,'registration_counters',registrationPrefix(now)),{value:1,patient_id:profile.patient_id}));
  await assertFails(setDoc(doc(db,'patients',profile.patient_id),{...profile,sensors:{}}));
  try { await registerPatient({name:'',age:30,sex:'Male'},db,now); throw new Error('Invalid form succeeded'); }
  catch(error) { if(!error.message.includes('patient name')) throw error; }
  if((await getDoc(doc(db,'registration_counters',registrationPrefix(now)))).exists()) throw new Error('Invalid form consumed an ID');
});
test('access entries and unrelated collections remain inaccessible',async()=>{
  for(const db of [environment.unauthenticatedContext().firestore(),viewer('admin@example.com',{admin:true})]) {
    await assertFails(getDoc(doc(db,'dashboard_access/viewer@example.com')));
    await assertFails(getDocs(collection(db,'dashboard_access')));
    await assertFails(getDocs(collection(db,'other')));
    await assertFails(setDoc(doc(db,'other/one'),{value:true}));
  }
});
test('patient deletion clears every gateway record collection and preserves other patients',async()=>{
  await environment.withSecurityRulesDisabled(async context=>{
    const db=context.firestore();
    await setDoc(doc(db,'patients/PAT-A/sessions/one'),{patient_id:'PAT-A'});
    await setDoc(doc(db,'patients/PAT-B'),{name:'Keep this patient'});
    await setDoc(doc(db,'patients/PAT-B/readings/one'),{patient_id:'PAT-B'});
  });
  const db=environment.unauthenticatedContext().firestore();
  await deletePatient('PAT-A',db,environment.unauthenticatedContext().storage());
  if((await getDoc(doc(db,'patients/PAT-A'))).exists()) throw new Error('Patient profile remains');
  for(const records of ['monitoring','readings','sessions','transcripts','care_events'])
    if(!(await getDocs(collection(db,'patients/PAT-A',records))).empty) throw new Error('Patient records remain');
  if(!(await getDoc(doc(db,'patients/PAT-B/readings/one'))).exists()) throw new Error('Another patient was altered');
});

test('the registration transaction rejects malformed mobile numbers without spending an ID', async () => {
  const db = environment.unauthenticatedContext().firestore(), now = new Date('2026-12-10T10:00:00Z');
  const patient = createPatientProfile({ name:'Fixture', age:21, sex:'Other' }, 1, now);
  const counter = doc(db, 'registration_counters', registrationPrefix(now));
  for (const mobile_number of ['123', 'not a phone', 9012345678]) {
    const batch = writeBatch(db);
    batch.set(doc(db, 'patients', patient.patient_id), { ...patient, mobile_number });
    batch.set(counter, { value:1, patient_id:patient.patient_id });
    await assertFails(batch.commit());
  }
  if ((await getDoc(counter)).exists()) throw Error('Rejected phone consumed a patient ID');
});
