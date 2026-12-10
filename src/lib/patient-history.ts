import { finite, imageUrl, record, text, timestamp, type Patient, type Reading, type Transcript } from './model.ts';

export const careLabels: Record<string, string> = {
  checkup: 'Checkup', recommended: 'Recommended', not_recommended: 'Not recommended',
  ai_suggestion: 'AI suggestion', treatment_done: 'Treatment performed', treatment_not_done: 'Treatment not performed',
  note: 'Clinical note', summary: 'Encounter summary',
};
export type CareEvent = { id: string; patientId: string; sessionId: string | null; at: number | null;
  category: string; text: string; author: string | null; model: string | null; version: string | null;
  review: string | null; sources: string[]; language: string | null; quality: string | null;
  deviceId: string | null; receivedAt: number | null; uploadedAt: number | null };
export type RecordImage = { url: string; label: string; at: number | null };
export type Session = { id: string; patientId: string; startedAt: number | null; endedAt: number | null;
  deviceId: string | null; mode: string | null; images: RecordImage[] };
export function normalizeCare(patientId: string, id: string, raw: unknown): CareEvent | null {
  const item = record(raw), content = text(item.text);
  if (!content || (item.patient_id && item.patient_id !== patientId)) return null;
  return { id, patientId, at: timestamp(item.captured_at), sessionId: text(item.monitoring_session_id),
    category: text(item.category) ?? 'note', text: content, author: text(item.recorded_by), model: text(item.model),
    version: text(item.model_version), review: text(item.review_status), language: text(item.language),
    quality: text(item.quality), deviceId: text(item.device_id), receivedAt: timestamp(item.received_at),
    uploadedAt: timestamp(item.uploaded_at), sources: Array.isArray(item.source_refs) ? item.source_refs.flatMap(v => text(v) ?? []) : [] };
}
export function normalizeSession(patientId: string, id: string, raw: unknown): Session | null {
  const item = record(raw);
  if ((item.patient_id && item.patient_id !== patientId) || (item.monitoring_session_id && item.monitoring_session_id !== id)) return null;
  const images = (Array.isArray(item.image_references) ? item.image_references : []).flatMap(v => {
    const ref = record(v), url = imageUrl(ref.url);
    return url ? [{ url, label: text(ref.caption) ?? text(ref.kind) ?? 'Visit image', at: timestamp(ref.captured_at) }] : [];
  });
  return { id, patientId, startedAt: timestamp(item.started_at), endedAt: timestamp(item.ended_at),
    deviceId: text(item.device_id), mode: text(item.recording_mode), images };
}

export type Visit = { id: string | null; session?: Session; at: number | null; readings: Reading[]; care: CareEvent[]; transcripts: Transcript[] };
export type PatientReport = { patient: Patient; visits: Visit[]; preview: boolean };
export function buildVisits(patientId: string, sessions: Session[], history: Reading[], latest: Reading | null, transcripts: Transcript[], care: CareEvent[]): Visit[] {
  const groups = new Map<string | null, Visit>();
  function group(id: string | null, at: number | null) {
    const visit = groups.get(id) ?? { id, at, readings: [], care: [], transcripts: [] };
    if (at !== null && (visit.at === null || at > visit.at)) visit.at = at;
    groups.set(id, visit);
    return visit as Visit;
  }
  sessions.filter(s => s.patientId === patientId).forEach(s => { group(s.id, s.startedAt).session = s; });
  care.filter(e => e.patientId === patientId).forEach(e => group(e.sessionId, e.at).care.push(e));
  transcripts.filter(t => t.patientId === patientId).forEach(t => group(t.sessionId, t.startedAt).transcripts.push(t));
  const readings = history.filter(r => r.patientId === patientId);
  if (latest?.patientId === patientId && !readings.some(r => latest.submissionId
    ? (r.submissionId ?? r.id) === latest.submissionId
    : r.id === latest.id || (latest.capturedAt !== null && r.capturedAt === latest.capturedAt && r.sessionId === latest.sessionId &&
        r.deviceId === latest.deviceId && r.sequence === latest.sequence && JSON.stringify(r.sensors) === JSON.stringify(latest.sensors) &&
        JSON.stringify(r.waveforms) === JSON.stringify(latest.waveforms)))) readings.push(latest);
  for (const r of readings) {
    const g = group(r.sessionId, r.capturedAt), id = r.submissionId ?? r.id;
    if (r.tab?.text && ['input', 'note'].includes(r.tab.kind) && !g.care.some(c => c.id === id)) {
      const note = normalizeCare(patientId, id, { text: r.tab.text, captured_at: r.capturedAt,
        monitoring_session_id: r.sessionId, device_id: r.deviceId, received_at: r.receivedAt, uploaded_at: r.uploadedAt });
      if (note) g.care.push(note);
    }
    if (!r.tab || hasMeasurements(r) || r.tab.kind === 'temperature') g.readings.push(r);
  }
  for (const g of groups.values()) {
    g.readings.sort((a,b) => (b.capturedAt ?? -Infinity) - (a.capturedAt ?? -Infinity) || a.id.localeCompare(b.id));
    g.care.sort((a,b) => (a.at ?? Infinity) - (b.at ?? Infinity) || a.id.localeCompare(b.id));
    g.transcripts.sort((a,b) => (a.startedAt ?? Infinity) - (b.startedAt ?? Infinity) || a.id.localeCompare(b.id));
  }
  return [...groups.values()].sort((a,b) => (b.at ?? -Infinity) - (a.at ?? -Infinity) || (a.id ?? '').localeCompare(b.id ?? ''));
}

export function hasMeasurements(r: Reading | null) {
  if (!r) return false;
  return Object.entries(r.sensors).some(([name, state]) => name !== 'scale' && state &&
    Object.entries(state.values).some(([k, v]) => finite(v) !== null && !['device_ms','quality_percent','missing_frames','sample_count','fifo_overflows'].includes(k))) ||
    Object.values(r.waveforms).some(w => w && !w.clear && w.values.some(Number.isFinite));
}
const sensorNames: Record<string, string> = { pulse: 'Optical pulse', ecg: 'ECG', mlx: 'Infrared surface temperature',
  dht: 'Room environment', bmp: 'Barometric sensor', weight: 'Weight', height: 'Height', gps: 'GPS',
  pressure: 'Pressure sensor', battery: 'Battery', scale: 'Station metadata' };
const fieldNames: Record<string, string> = { spo2_percent: 'Estimated SpO₂', candidate_bpm: 'Candidate ECG rate · unreliable',
  object_c: 'Surface temperature', ambient_c: 'Ambient temperature', temperature_c: 'Temperature',
  humidity_percent: 'Relative humidity', pressure_hpa: 'Air pressure', voltage_v: 'Voltage', quality_percent: 'Signal quality',
  weight: 'Weight', height: 'Height', raw: 'Raw pressure counts', missing_frames: 'Missing ECG frames', device_ms: 'Station clock' };
export const humanize = (s: string) => s.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
export const sensorLabel = (s: string) => sensorNames[s] ?? humanize(s);
const defaultUnits: Record<string, string> = { heart_rate_bpm: 'bpm', candidate_bpm: 'bpm', weight: 'kg', height: 'mm',
  raw: 'counts', device_ms: 'ms', voltage_v: 'V', pressure_hpa: 'hPa', sample_rate_hz: 'Hz', battery_v: 'V' };
export type MeasurementRow = { sensor: string; label: string; value: string; unit: string; status: string; sourceTime: string };
export function measurementRows(r: Reading): MeasurementRow[] {
  return Object.entries(r.sensors).flatMap(([name, state]) => {
    if (!state) return [];
    const sourceTime = [state.capturedAt != null ? dateLabel(state.capturedAt) : '', state.ageSeconds != null ? state.ageSeconds + ' s old at capture' : ''].filter(Boolean).join(' · ');
    const entries = Object.entries(state.values);
    if (!entries.length) return [{ sensor: sensorLabel(name), label: 'Measurement', value: 'Unavailable', unit: '', status: state.status, sourceTime }];
    return entries.map(([key, v]) => {
      const rawUnit = r.units?.[key] ?? defaultUnits[key] ?? (key.endsWith('_c') ? '°C' : key.endsWith('_percent') ? '%' : '');
      const unit = rawUnit === 'degC' ? '°C' : rawUnit.replace(' (unreliable)', '');
      const label = key === 'heart_rate_bpm' ? (name === 'pulse' ? 'Optical heart rate' : 'ECG-derived heart rate') : fieldNames[key] ?? humanize(key);
      return { sensor: sensorLabel(name), label, value: v === null ? 'Unavailable' : String(v), unit, status: state.status, sourceTime };
    });
  });
}
const indiaTime = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', year: 'numeric', month: 'short',
  day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
export const dateLabel = (at: number | null | undefined) => at == null || !Number.isFinite(new Date(at).getTime())
  ? 'Time unavailable' : indiaTime.format(at) + ' IST';
export function offsetLabel(ms: number | null) {
  if (ms === null) return 'Time unrecorded';
  const seconds = Math.floor(ms / 1000);
  return String(Math.floor(seconds / 60)) + ':' + String(seconds % 60).padStart(2, '0') + '.' + String(Math.floor(ms % 1000)).padStart(3, '0');
}
export const careTitle = (e: CareEvent) => careLabels[e.category] ?? humanize(e.category);
export const careMetadata = (e: CareEvent) => [
  e.author && 'Recorded by ' + e.author, e.model && 'Model ' + e.model, e.version, e.language,
  e.review || (e.category === 'ai_suggestion' ? 'Review status unrecorded' : null), e.quality,
  e.sources.length > 0 && 'Sources · ' + e.sources.join(', '),
].filter(Boolean).join(' · ');
export const profileFields = (p: Patient) => [
  ['Patient ID', p.displayId ?? p.id], ...(p.displayId && p.displayId !== p.id ? [['Record ID', p.id]] : []),
  ['Age', p.age === null ? 'Not recorded' : p.age + ' years'], ['Sex', p.sex],
  ['Mobile number', p.mobile ?? 'Not recorded'], ['Registered', dateLabel(p.registeredAt)],
  ...[['Clinician',p.clinician], ['Ward',p.ward], ['Bed',p.bed], ['Other contact',p.contact], ['Device',p.deviceId], ['Profile notes',p.notes]]
    .flatMap(([label,value]) => value ? [[label!, value]] : []),
];
