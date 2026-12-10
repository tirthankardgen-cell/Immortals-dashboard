import { collection, doc, runTransaction, serverTimestamp, type FieldValue } from 'firebase/firestore';
import { getFirebase } from './firebase.ts';
import { normalizePatient, type Patient } from './model.ts';
import { mobileNumber, operatorName, patientAge, patientName, patientSex } from './patient-profile.ts';

export function editableProfile(patient: Patient) {
  return { name: patient.name, age: patient.age?.toString() ?? '', sex: patient.sex === 'Not entered' ? '' : patient.sex,
    mobile_number: patient.mobile ?? '', clinician: patient.clinician ?? '', ward: patient.ward ?? '', bed: patient.bed ?? '',
    contact: patient.contact ?? '', notes: patient.notes ?? '' };
}
type Values = ReturnType<typeof editableProfile>;
export type ProfileField = keyof Values;
export const profileLabels: Record<ProfileField, string> = { name: 'Patient name', age: 'Age (years)', sex: 'Sex', mobile_number: 'Mobile number',
  clinician: 'Clinician', ward: 'Ward', bed: 'Bed', contact: 'Other contact', notes: 'Profile notes' };
export const fieldLimits = { name: 80, mobile_number: 28, clinician: 120, ward: 80, bed: 40, contact: 200, notes: 2000 };

function fieldValue(field: ProfileField, raw: string): string | number {
  const value = raw.trim();
  switch (field) {
    case 'name': return patientName(raw);
    case 'age': return patientAge(value ? Number(value) : NaN);
    case 'sex': return patientSex(value);
    case 'mobile_number': return value ? mobileNumber(value) : '';
    default:
      if (Array.from(value).length > fieldLimits[field]) throw Error(profileLabels[field] + ' is too long.');
      return value;
  }
}
export async function savePatientDetails(id: string, initial: Values, draft: Values, operator: string, db = getFirebase().db) {
  const changes = (Object.keys(initial) as ProfileField[]).filter(field => initial[field] !== draft[field])
    .map(field => ({ field, value: fieldValue(field, draft[field]) }));
  if (!changes.length) return;
  const editor = operatorName(operator);
  const target = doc(db, 'patients', id);
  const event = doc(collection(target, 'profile_changes'));
  await runTransaction(db, async transaction => {
    const current = await transaction.get(target), raw = current.data();
    if (!raw || (raw.patient_id && raw.patient_id !== id) || raw.image_uploads_closed) throw Error('This patient record is unavailable for editing.');
    const values = editableProfile(normalizePatient(id, raw));
    const patch: Record<string, string | number | FieldValue> = { 'profile_edits.edited_by': editor, 'profile_edits.edited_at': serverTimestamp(), 'profile_edits.edit_id': event.id };
    const fields: ProfileField[] = [];
    for (const { field, value } of changes) {
      if (values[field] !== initial[field] && values[field] !== String(value))
        throw Error(profileLabels[field] + ' changed while you were editing. Cancel and reopen the form to review the latest value.');
      if (values[field] === String(value)) continue;
      fields.push(field);
      patch['profile_edits.' + field] = value;
    }
    // The gateway uses the original registration fields to match offline submissions.
    if (fields.length) {
      transaction.update(target, patch);
      transaction.set(event, { patient_id: id, operator: editor, edited_at: serverTimestamp(), fields });
    }
  });
}
