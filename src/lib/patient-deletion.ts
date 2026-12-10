import { collection, deleteDoc, doc, getDocs, limit, query, runTransaction, writeBatch, type Firestore } from 'firebase/firestore';
import { deletePatientImages, patientImageStorage } from './patient-images.ts';
import { getFirebase } from './firebase.ts';

export async function deletePatient(patientId: string, db: Firestore = getFirebase().db, storage = patientImageStorage()) {
  if (!patientId || patientId.includes('/') || patientId.length > 256) throw new Error('Invalid patient ID.');
  const patient = doc(db, 'patients', patientId);
  const exists = await runTransaction(db, async tx => {
    if (!(await tx.get(patient)).exists()) return false;
    tx.update(patient, { image_uploads_closed: true });
    return true;
  });
  if (exists) await deletePatientImages(patientId, storage);
  // Firestore does not delete subcollections when their parent is removed.
  // Clear the gateway's record collections before deleting the patient profile.
  for (const records of ['monitoring', 'readings', 'sessions', 'transcripts', 'care_events', 'profile_changes']) {
    const target = collection(db, 'patients', patientId, records);
    for (;;) {
      const snapshot = await getDocs(query(target, limit(200)));
      if (snapshot.empty) break;
      const batch = writeBatch(db);
      snapshot.docs.forEach(record => batch.delete(record.ref));
      await batch.commit();
    }
  }
  await deleteDoc(patient);
}
