import { connectStorageEmulator, deleteObject, getDownloadURL, getMetadata, getStorage, list, ref, uploadBytes, type FirebaseStorage } from 'firebase/storage';
import { getFirebase } from './firebase.ts';
import { operatorName } from './patient-profile.ts';
import type { RecordImage } from './patient-history.ts';

export const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
export const maxImageBytes = 8 * 1024 * 1024;
export type ImageKind = 'portrait' | 'prescription' | 'injury' | 'image';
export type PatientImage = RecordImage & { patientId: string; sessionId: string | null; kind: ImageKind; uploadedAt: number };
type ImageInput = { kind: ImageKind; sessionId: string | null; caption: string; at: string; operator: string };
const labels = { portrait: 'Patient photograph', prescription: 'Prescription', injury: 'Injury image', image: 'Visit image' };
let storage: FirebaseStorage | undefined;
export function patientImageStorage() {
  if (!storage) {
    const { app } = getFirebase();
    storage = getStorage(app);
    const port = process.env.NEXT_PUBLIC_STORAGE_EMULATOR_PORT;
    if (port && app.options.projectId?.startsWith('demo-')) connectStorageEmulator(storage, '127.0.0.1', Number(port));
    storage.maxOperationRetryTime = 15000;
    storage.maxUploadRetryTime = 60000;
  }
  return storage;
}
function folder(patientId: string, bucket: FirebaseStorage) {
  if (!patientId || patientId.includes('/') || patientId.length > 256) throw Error('Invalid patient ID.');
  return ref(bucket, 'patients/' + patientId + '/images');
}
export async function uploadPatientImage(patientId: string, imageId: string, file: Blob, input: ImageInput, bucket = patientImageStorage()) {
  if (!imageTypes.includes(file.type) || !file.size || file.size > maxImageBytes) throw Error('Choose a JPEG, PNG or WebP image up to 8 MB.');
  const caption = input.caption.trim();
  if (Array.from(caption).length > 200) throw Error('Use a caption of up to 200 characters.');
  if (input.kind !== 'portrait' && !/^[0-9a-f-]{36}$/.test(imageId)) throw Error('Invalid image identifier.');
  const target = ref(folder(patientId, bucket), input.kind === 'portrait' ? 'portrait' : imageId);
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()));
  const digest = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  const metadata = {kind: input.kind, session_id: input.sessionId ?? '', caption, captured_at: input.at, operator: operatorName(input.operator), sha256: digest};
  try {
    await uploadBytes(target, file, { contentType: file.type, cacheControl: 'private, no-store', customMetadata: metadata });
  } catch (error) {
    // A lost response can leave a completed immutable attachment at this ID.
    const saved = await getMetadata(target).catch(() => null);
    if (!saved || !Object.entries(metadata).every(([k,v]) => saved.customMetadata?.[k] === v)) throw error;
  }
}
export async function loadPatientImages(patientId: string, bucket = patientImageStorage(), cancelled = () => false) {
  const directory = folder(patientId, bucket), images: PatientImage[] = [];
  let pageToken: string | undefined;
  do {
    const page = await list(directory, { maxResults: 100, pageToken });
    for (let i = 0; i < page.items.length && !cancelled(); i += 6) {
      const batch = await Promise.all(page.items.slice(i, i + 6).map(async item => {
        try {
          const [metadata, url] = await Promise.all([getMetadata(item), getDownloadURL(item)]);
          const m = metadata.customMetadata ?? {}, kind = m.kind;
          if (kind !== 'portrait' && kind !== 'prescription' && kind !== 'injury' && kind !== 'image') return null;
          const at = Date.parse(m.captured_at ?? '');
          return { patientId, kind, sessionId: m.session_id || null, label: m.caption ? labels[kind] + ' · ' + m.caption : labels[kind], operator: m.operator ?? null,
            at: Number.isFinite(at) ? at : null, uploadedAt: Date.parse(metadata.updated), url } satisfies PatientImage;
        } catch (error) {
          if (error instanceof Error && 'code' in error && error.code === 'storage/object-not-found') return null;
          throw error;
        }
      }));
      for (const image of batch) if (image) images.push(image);
    }
    pageToken = page.nextPageToken;
  } while (pageToken && !cancelled());
  return images.sort((a,b) => (b.at ?? b.uploadedAt) - (a.at ?? a.uploadedAt) || a.url.localeCompare(b.url));
}
export async function deletePatientImages(patientId: string, bucket = patientImageStorage()) {
  const directory = folder(patientId, bucket);
  for (;;) {
    const page = await list(directory, { maxResults: 20 });
    if (!page.items.length) return;
    await Promise.all(page.items.map(item => deleteObject(item).catch(error => {
      if (error.code !== 'storage/object-not-found') throw error;
    })));
  }
}
