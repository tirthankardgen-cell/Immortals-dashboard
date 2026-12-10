import type { RecordImage } from './patient-history.ts';
export type ImageKind = 'portrait' | 'prescription' | 'injury' | 'image';
export type PatientImage = RecordImage & {
  patientId: string;
  sessionId: string | null;
  kind: ImageKind;
  uploadedAt: number;
};
