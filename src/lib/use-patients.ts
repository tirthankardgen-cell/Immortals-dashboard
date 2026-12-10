'use client';
import { useCallback, useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, documentId, limit, orderBy, query, startAfter, onSnapshot, type QueryDocumentSnapshot } from 'firebase/firestore';
import { useWorkspace } from '@/components/workspace-provider';
import { dataError, getFirebase, type DataError } from './firebase';
import { normalizePatient, normalizeReading, normalizeTranscript, record, text, type Patient, type Reading, type Transcript } from './model';
import { hasMeasurements, normalizeSession, normalizeCare, normalizeProfileChange } from './patient-history';
import { previewHistory, previewPatients, previewReading, previewTranscripts, previewCare, previewSessions } from './preview';

export type DataState<T> = { key: string; status: 'loading' | 'ready' | 'error';
  data: T; error: DataError | null; cached: boolean };
const timeoutError: DataError = { kind: 'network', message: 'The patient connection is taking longer than expected. Please try again.' };
const loading = <T,>(key: string, data: T): DataState<T> => ({ key, status: 'loading', data, error: null, cached: false });
const ready = <T,>(key: string, data: T, cached = false): DataState<T> => ({ key, status: 'ready', data, error: null, cached });

function useLiveCollection<T>(path: string, decode: (id: string, raw: unknown) => T | null,
  previewData: T[]): DataState<T[]> {
  const { preview, refreshKey } = useWorkspace();
  const key = `${path}:${refreshKey}`;
  const [state, setState] = useState<DataState<T[]>>(loading('', []));
  useEffect(() => {
    if (preview) return;
    let settled = false;
    const timer = setTimeout(() => { if (!settled) setState({ ...loading(key, []), status: 'error', error: timeoutError }); }, 12000);
    const source = collection(getFirebase().db, path);
    const unsubscribe = onSnapshot(source, { includeMetadataChanges: true }, snapshot => {
      if (snapshot.metadata.fromCache && snapshot.empty) return;
      settled = true;
      setState(ready(key, snapshot.docs.flatMap(item => {
        const value = decode(item.id, item.data()); return value ? [value] : [];
      }), snapshot.metadata.fromCache));
    }, error => { settled = true; setState({ ...loading(key, []), status: 'error', error: dataError(error) }); });
    return () => { clearTimeout(timer); unsubscribe(); };
  }, [preview, path, decode, key]);
  return preview ? ready('preview', previewData) : state.key === key ? state : loading(key, []);
}
const decodePatient = (id: string, raw: unknown) => {
  const storedId = text(record(raw).patient_id);
  return storedId && storedId !== id ? null : normalizePatient(id, raw);
};
export function usePatients(): DataState<Patient[]> {
  return useLiveCollection('patients', decodePatient, previewPatients);
}

function useLiveDocument<T>(path: string, decode: (id: string, raw: unknown) => T | null,
  previewData: T | null, enabled = true): DataState<T | null> {
  const { preview, refreshKey } = useWorkspace();
  const key = `${path}:${refreshKey}`;
  const [state, setState] = useState<DataState<T | null>>(loading('', null));
  useEffect(() => {
    if (preview || !enabled) return;
    let settled = false;
    const timer = setTimeout(() => { if (!settled) setState({ ...loading(key, null), status: 'error', error: timeoutError }); }, 12000);
    const unsubscribe = onSnapshot(doc(getFirebase().db, path), { includeMetadataChanges: true }, snapshot => {
      if (snapshot.metadata.fromCache && !snapshot.exists()) return;
      settled = true;
      const value = snapshot.exists() ? decode(snapshot.id, snapshot.data()) : null;
      if (snapshot.exists() && value === null) {
        setState({ ...loading(key, null), status: 'error', error: { kind: 'unknown', message: 'This record could not be verified.' } });
      } else setState(ready(key, value, snapshot.metadata.fromCache));
    }, error => { settled = true; setState({ ...loading(key, null), status: 'error', error: dataError(error) }); });
    return () => { clearTimeout(timer); unsubscribe(); };
  }, [preview, path, decode, key, enabled]);
  return preview ? ready('preview', previewData) : state.key === key ? state : loading(key, null);
}
export function usePatient(id: string) {
  return useLiveDocument(`patients/${id}`, decodePatient, previewPatients.find(patient => patient.id === id) ?? null);
}
export function useLatest(id: string, enabled = true) {
  const decode = useCallback((docId: string, raw: unknown) => normalizeReading(id, docId, raw), [id]);
  return useLiveDocument(`patients/${id}/monitoring/latest`, decode, previewReading(id), enabled);
}
export function useHistory(id: string): DataState<Reading[]> {
  const decode = useCallback((docId: string, raw: unknown) => normalizeReading(id, docId, raw), [id]);
  return useLiveCollection(`patients/${id}/readings`, decode, previewHistory(id));
}
export function useTranscripts(id: string): DataState<Transcript[]> {
  const decode = useCallback((docId: string, raw: unknown) => normalizeTranscript(id, docId, raw), [id]);
  return useLiveCollection(`patients/${id}/transcripts`, decode, previewTranscripts(id));
}

export function useCare(id: string) {
  const decode = useCallback((docId: string, raw: unknown) => normalizeCare(id, docId, raw), [id]);
  return useLiveCollection('patients/' + id + '/care_events', decode, previewCare(id));
}
export function useProfileChanges(id: string) {
  const decode = useCallback((docId: string, raw: unknown) => normalizeProfileChange(id, docId, raw), [id]);
  return useLiveCollection('patients/' + id + '/profile_changes', decode, []);
}
export function useSessions(id: string) {
  const decode = useCallback((docId: string, raw: unknown) => normalizeSession(id, docId, raw), [id]);
  return useLiveCollection('patients/' + id + '/sessions', decode, previewSessions(id));
}

// Older gateways sometimes put a note in monitoring/latest. Use bounded history pages for those records.
async function historicalMeasurement(id: string, cancelled: () => boolean, any: boolean) {
  const source = collection(getFirebase().db, 'patients', id, 'readings');
  let last: QueryDocumentSnapshot | undefined, newest: Reading | null = null;
  while (!cancelled()) {
    const snap = await getDocs(query(source, orderBy(documentId()), ...(last ? [startAfter(last)] : []), limit(40)));
    if (snap.metadata.fromCache) throw { code: 'unavailable' };
    for (const doc of snap.docs) {
      const reading = normalizeReading(id, doc.id, doc.data());
      if (reading && hasMeasurements(reading)) {
        if (any) return reading;
        if (!newest || (reading.capturedAt ?? -Infinity) > (newest.capturedAt ?? -Infinity)) newest = reading;
      }
    }
    if (snap.size < 40) break;
    last = snap.docs.at(-1);
  }
  return newest;
}
export function useDirectoryMeasurement(id: string, enabled: boolean) {
  const latest = useLatest(id, enabled), { preview, refreshKey } = useWorkspace();
  const [state, setState] = useState<DataState<Reading | null>>(loading('', null));
  const fallback = latest.status === 'ready' && !hasMeasurements(latest.data) && !preview;
  const key = id + ':' + refreshKey + ':' + (latest.data?.submissionId ?? latest.data?.capturedAt ?? '');
  useEffect(() => {
    if (!enabled || !fallback) return;
    let cancelled = false;
    historicalMeasurement(id, () => cancelled, false).then(r => {
      if (!cancelled) setState(ready(key, r));
    }).catch(error => {
      if (!cancelled) setState({ ...loading(key, null), status: 'error', error: dataError(error) });
    });
    return () => { cancelled = true; };
  }, [enabled, fallback, key, id]);
  if (!fallback) return latest;
  return state.key === key ? state : loading(key, null);
}

// Old profiles have no measurement summary. Only a measurement filter scans all candidates.
// Keep at most eight document reads in flight even for a large directory.
export function useMeasurementIndex(ids: string[], active: boolean): DataState<Record<string, boolean>> {
  const { preview, refreshKey } = useWorkspace(), idsKey = JSON.stringify(ids);
  const key = idsKey + ':' + refreshKey;
  const [state, setState] = useState<DataState<Record<string, boolean>>>(loading('', {}));
  useEffect(() => {
    if (preview || !active) return;
    let cancelled = false, index = 0;
    const candidates: string[] = JSON.parse(idsKey), results: Record<string, boolean> = {};
    const timer = setTimeout(() => { if (!cancelled) setState({ ...loading(key, {}), status: 'error', error: timeoutError }); }, 30000);
    async function worker() {
      while (!cancelled && index < candidates.length) {
        const id = candidates[index++];
        const snapshot = await getDoc(doc(getFirebase().db, 'patients', id, 'monitoring', 'latest'));
        if (snapshot.metadata.fromCache) throw { code: 'unavailable' };
        const latest = snapshot.exists() ? normalizeReading(id, snapshot.id, snapshot.data()) : null;
        results[id] = hasMeasurements(latest) || Boolean(await historicalMeasurement(id, () => cancelled, true));
      }
    }
    Promise.all(Array.from({ length: Math.min(8, candidates.length) }, worker)).then(() => {
      if (!cancelled) setState(ready(key, results));
    }).catch(error => {
      if (!cancelled) setState({ ...loading(key, {}), status: 'error', error: dataError(error) });
      cancelled = true;
    }).finally(() => clearTimeout(timer));
    return () => { cancelled = true; clearTimeout(timer); };
  }, [active, idsKey, key, preview]);
  return !active ? ready(key, {}) : preview ? ready(key, Object.fromEntries(ids.map(id => [id, hasMeasurements(previewReading(id))])))
    : state.key === key ? state : loading<Record<string, boolean>>(key, {});
}
