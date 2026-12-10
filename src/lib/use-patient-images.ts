'use client';
import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '@/components/workspace-provider';
import { loadPatientImages, patientImageStorage, type PatientImage } from './patient-images';
import type { DataState } from './use-patients';

const empty: PatientImage[] = [];
export function usePatientImages(id: string) {
  const { preview, refreshKey } = useWorkspace();
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision(n => n + 1), [setRevision]);
  const key = id + ':' + refreshKey + ':' + revision;
  const [stored, setStored] = useState<DataState<PatientImage[]> | null>(null);
  useEffect(() => {
    if (preview) return;
    let cancelled = false;
    loadPatientImages(id, patientImageStorage(), () => cancelled).then(data => {
      if (!cancelled) setStored({ key, data, status: 'ready', error: null, cached: false });
    }).catch(() => {
      if (!cancelled) setStored({ key, data: empty, status: 'error', cached: false,
        error: { kind: 'network', message: 'Could not load stored patient images.' } });
    });
    return () => { cancelled = true; };
  }, [id, key, preview]);
  useEffect(() => {
    if (preview) return;
    window.addEventListener('focus', reload);
    window.addEventListener('online', reload);
    return () => { window.removeEventListener('focus', reload); window.removeEventListener('online', reload); };
  }, [preview, reload]);
  const state: DataState<PatientImage[]> = !preview && stored?.key === key ? stored :
    { key, data: empty, status: preview ? 'ready' : 'loading', cached: false, error: null };
  return { ...state, reload };
}
