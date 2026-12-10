'use client';
import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Activity, AudioLines, CalendarDays, ChevronDown, ClipboardList, Download, FileImage, HeartPulse, LoaderCircle, UserRound } from 'lucide-react';
import { useCare, useHistory, useLatest, usePatient, useSessions, useTranscripts } from '@/lib/use-patients';
import { finite, initials, monitoringState, sensorFresh, type Patient, type Reading, type SensorName, type Transcript } from '@/lib/model';
import { buildVisits, careMetadata, careTitle, dateLabel, hasMeasurements, measurementRows, offsetLabel, profileFields, type CareEvent, type PatientReport, type RecordImage, type Visit } from '@/lib/patient-history';
import { traceGeometry, traceSvg, type TraceKind } from '@/lib/trace';
import { useCaptureClock, useWorkspace } from './workspace-provider';
import { DataMessage, LoadingPanel, StatusPill } from './ui';
import { DeletePatientButton } from './delete-patient';

function RecordPhoto({ image, portrait = false }: { image: RecordImage; portrait?: boolean }) {
  const [failed, setFailed] = useState(false);
  return <figure className={portrait ? 'portrait' : 'visit-image'}>
    <a href={image.url} target="_blank" rel="noreferrer">{failed ? <span>Open image reference</span> :
      <Image unoptimized src={image.url} width={portrait ? 96 : 420} height={portrait ? 96 : 260} alt={image.label} onError={() => setFailed(true)}/>}</a>
    {!portrait && <figcaption>{image.label}{image.at !== null && ' · ' + dateLabel(image.at)}</figcaption>}
  </figure>;
}
function ReportDownload({ report, ready, reason }: { report: PatientReport; ready: boolean; reason: string }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function download() {
    if (busy || !ready) return;
    setBusy(true); setError('');
    try {
      const { downloadReport } = await import('@/lib/patient-pdf');
      await downloadReport(report);
    } catch { setError('Could not prepare the PDF. Please try again.'); }
    finally { setBusy(false); }
  }
  return <div className="export-control"><button className="button primary" disabled={!ready || busy} onClick={() => void download()}>
    {busy ? <LoaderCircle className="animate-spin" size={16}/> : <Download size={16}/>} {busy ? 'Preparing PDF…' : 'Download full PDF'}</button>
    {(!ready || error) && <small role="status">{error || reason}</small>}</div>;
}
function PatientProfile({ patient, children }: { patient: Patient; children: React.ReactNode }) {
  return <section id="information" className="profile surface">
    <div className="profile-top">{patient.photo ? <RecordPhoto portrait image={{ url: patient.photo, label: patient.name, at: null }}/> : <span className="avatar profile-avatar">{initials(patient.name)}</span>}
      <div><span className="record-label">Patient record</span><h1>{patient.name}</h1><span className="record-id">{patient.displayId ?? patient.id}</span></div>{children}</div>
    <dl className="facts">{profileFields(patient).filter(([label]) => label !== 'Patient ID').map(([label,value]) => <div key={label} className={label === 'Profile notes' ? 'wide' : ''}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </section>;
}
function Trace({ reading, kind }: { reading: Reading; kind: TraceKind }) {
  const wave = reading.waveforms[kind], geometry = useMemo(() => traceGeometry(wave, kind), [wave, kind]);
  const svg = useMemo(() => geometry ? traceSvg(geometry, kind) : null, [geometry, kind]);
  const title = kind === 'ecg' ? 'ECG rhythm strip' : 'Optical pulse waveform';
  const status = wave?.status ?? reading.sensors[kind]?.status;
  return <figure className="trace"><div className="trace-heading"><strong><Activity size={16}/>{title}</strong><span>{wave?.unit ?? 'Unit unavailable'}</span></div>
    {geometry && svg ? <><div className="strip-layout"><div className="y-axis">{[...geometry.ticks].reverse().map(t => <span key={t}>{t}</span>)}</div>
      <div className="strip" role="img" aria-label={title + ', eight seconds ending at capture'} dangerouslySetInnerHTML={{ __html: svg }}/></div>
      <div className="time-axis">{['−8 s','−6 s','−4 s','−2 s','0 s'].map(t => <span key={t}>{t}</span>)}</div>
      <figcaption>Time relative to capture · Major grid 0.2 s × {geometry.step} {wave?.unit}{status && ' · ' + status}</figcaption></> :
      <p className="section-empty">{wave?.clear ? 'Trace cleared at capture.' : 'No waveform samples available.'} {status}</p>}
  </figure>;
}
function MeasurementTable({ reading }: { reading: Reading }) {
  const rows = measurementRows(reading);
  return rows.length ? <div className="measurement-table"><table><thead><tr><th>Source / field</th><th>Reading</th><th>Quality / source time</th></tr></thead>
      <tbody>{rows.map((row,i) => <tr key={i}><td>{row.label}<small>{row.sensor}</small></td><td>{row.value} {row.unit}</td><td>{row.status}<small>{row.sourceTime}</small></td></tr>)}</tbody></table></div> : <p className="section-empty">No sensor values recorded.</p>;
}
function CaptureDetails({ reading }: { reading: Reading }) {
  const [open, setOpen] = useState(false);
  return <details className="capture" onToggle={event => setOpen(event.currentTarget.open)}><summary><span><strong>{dateLabel(reading.capturedAt)}</strong><small>{reading.submissionId ?? reading.id}</small></span><ChevronDown size={16}/></summary>
    {open && <><p className="metadata">{[reading.deviceId, reading.recordingMode, reading.radioSession && 'Radio session ' + reading.radioSession,
      reading.sequence != null && 'Sequence ' + reading.sequence, 'Gateway received ' + dateLabel(reading.receivedAt), 'Uploaded ' + dateLabel(reading.uploadedAt)].filter(Boolean).join(' · ')}</p>
    <MeasurementTable reading={reading}/>
    {(['ecg','pulse'] as const).filter(k => reading.waveforms[k]).map(k => <Trace key={k} reading={reading} kind={k}/>)}
    </>}
  </details>;
}
function CareEntry({ entry }: { entry: CareEvent }) {
  const ai = entry.category === 'ai_suggestion';
  return <article className={'care-entry' + (ai ? ' ai-entry' : '')}><div className="entry-heading"><strong>{careTitle(entry)}</strong><time>{dateLabel(entry.at)}</time></div>
    <p>{entry.text}</p><small>{careMetadata(entry)}</small><small className="event-id">Event {entry.id}{entry.deviceId && ' · ' + entry.deviceId}</small></article>;
}
function TranscriptEntry({ item }: { item: Transcript }) {
  return <article className="transcript"><div className="entry-heading"><strong>{item.language ?? 'Language unrecorded'}</strong><time>{dateLabel(item.startedAt)}</time></div>
    <div className="metadata">{[item.model, item.version, item.diarization, item.quality, item.review, item.endedAt && 'Ended ' + dateLabel(item.endedAt)].filter(Boolean).join(' · ')}</div>
    {item.fullText && <p>{item.fullText}</p>}{item.segments.map((s,i) => <div className="speech-line" key={i}><div><strong>{s.speakerId}</strong><small>{s.startMs === null ? 'Time unrecorded' : offsetLabel(s.startMs) + ' – ' + offsetLabel(s.endMs)}</small></div><p>{s.text}{s.quality && <small>{s.quality}</small>}</p></div>)}
    {!item.fullText && !item.segments.length && <p className="section-empty">No transcript text supplied.</p>}
    <small className="event-id">Transcript {item.id}{item.deviceId && ' · ' + item.deviceId}</small></article>;
}
function VisitCard({ visit, speechAnchor }: { visit: Visit; speechAnchor: boolean }) {
  const session = visit.session;
  return <article className="visit surface"><header className="visit-header"><span className="visit-icon"><CalendarDays size={20}/></span><div>
    <h3>{visit.id ? dateLabel(session?.startedAt ?? visit.at) : 'Session unrecorded'}</h3><small>{visit.id ?? 'Records without a session identifier'}</small></div></header>
    {session && <p className="metadata">{[session.deviceId, session.mode, session.endedAt && 'Ended ' + dateLabel(session.endedAt)].filter(Boolean).join(' · ')}</p>}
    {visit.care.length > 0 && <section className="visit-section"><h4><ClipboardList size={16}/>Checkup, recommendations & treatment</h4>{visit.care.map(e => <CareEntry key={e.id} entry={e}/>)}</section>}
    {visit.readings.length > 0 && <section className="visit-section"><h4><HeartPulse size={16}/>Measurement captures <span>{visit.readings.length}</span></h4>{visit.readings.map(r => <CaptureDetails key={r.id} reading={r}/>)}</section>}
    {visit.transcripts.length > 0 && <section className="visit-section" id={speechAnchor ? 'transcripts' : undefined}><h4><AudioLines size={16}/>Transcription</h4>{visit.transcripts.map(t => <TranscriptEntry key={t.id} item={t}/>)}</section>}
    {!!session?.images.length && <section className="visit-section"><h4><FileImage size={16}/>Prescription & injury images</h4><div className="image-grid">{session.images.map((im,i) => <RecordPhoto key={i} image={im}/>)}</div></section>}
    {!visit.readings.length && !visit.care.length && !visit.transcripts.length && !session?.images.length && <p className="section-empty">No visit details supplied.</p>}
  </article>;
}
function LatestCapture({ r, historical }: { r: Reading; historical: boolean }) {
  const now = useCaptureClock(r.capturedAt, !historical && r.recordingMode !== 'submitted_snapshot');
  const state = monitoringState(r, now), frozen = historical || state === 'recorded';
  const cards: [string, string, string, string][] = [
    ['Optical heart rate','pulse','heart_rate_bpm','bpm'], ['Estimated SpO₂','pulse','spo2_percent','%'],
    ['Infrared surface temperature','mlx','object_c','°C'], ['ECG-derived heart rate','ecg','heart_rate_bpm','bpm'],
    ['Candidate ECG rate · unreliable','ecg','candidate_bpm','bpm'], ['Weight','weight','weight',r.units?.weight ?? 'kg'],
    ['Height','height','height',r.units?.height ?? 'mm'],
  ];
  return <div className="surface latest"><div className="capture-date"><span>{dateLabel(r.capturedAt)}</span><StatusPill status={historical ? 'recorded' : state}/></div>
    <div className="metric-cards">{cards.filter(([,s,k]) => r.sensors[s] && (k !== 'candidate_bpm' || finite(r.sensors.ecg?.values[k]) !== null)).map(([label,s,k,unit]) => {
      const sensor = r.sensors[s]!, fresh = frozen || sensorFresh(r, s as SensorName, now);
      const value = fresh ? finite(sensor.values[k]) : null;
      return <div key={k+s}><span>{label}</span><strong>{value ?? '—'} <em>{unit}</em></strong><small>{fresh ? sensor.status : 'No recent sample'}</small></div>;
    })}</div>
    {(frozen || sensorFresh(r, 'ecg', now)) && r.waveforms.ecg && <Trace reading={r} kind="ecg"/>}
    {!frozen && state !== 'monitoring' && <p className="section-empty">This live sample has expired. Its capture-time values are in visit history.</p>}
    {frozen && <details className="latest-fields" open={cards.some(([,s,k]) => finite(r.sensors[s]?.values[k]) !== null) ? undefined : true}><summary>All captured fields and signal quality</summary><MeasurementTable reading={r}/></details>}
    <a className="text-button" href="#history">View visit history</a></div>;
}
export function PatientDetail({ patientId }: { patientId: string }) {
  const profile = usePatient(patientId), latest = useLatest(patientId), history = useHistory(patientId), sessions = useSessions(patientId);
  const speech = useTranscripts(patientId), care = useCare(patientId), { preview, refresh } = useWorkspace(), params = useSearchParams();
  const visits = useMemo(() => buildVisits(patientId, sessions.data, history.data, latest.data, speech.data, care.data),
    [patientId, sessions.data, history.data, latest.data, speech.data, care.data]);
  const sources = [profile, latest, history, sessions, speech, care], ready = sources.every(s => s.status === 'ready' && !s.cached);
  const issues = [['Latest readings',latest], ['Visit sessions',sessions], ['Measurement history',history], ['Care history',care], ['Transcription',speech]] as const;
  const legacy = params.get('section');
  useEffect(() => { if (ready && legacy && !window.location.hash) document.getElementById(legacy)?.scrollIntoView(); }, [ready, legacy]);
  if (profile.status === 'loading') return <LoadingPanel/>;
  if (profile.status === 'error') return <DataMessage error={profile.error}/>;
  if (!profile.data) return <DataMessage missing/>;
  const patient = profile.data, captures = visits.flatMap(v => v.readings);
  const newest = captures.filter(r => hasMeasurements(r)).sort((a,b) => (b.capturedAt ?? 0) - (a.capturedAt ?? 0))[0] ?? captures[0];
  const speechVisit = visits.find(v => v.transcripts.length);
  const failures = issues.filter(([, s]) => s.status === 'error');
  const pending = sources.some(s => s.status === 'loading'), cached = sources.some(s => s.cached);
  return <>
    <PatientProfile patient={patient}><ReportDownload key={patient.id} report={{ patient, visits, preview }} ready={ready}
      reason={failures.length ? 'Retry the unavailable sections to export the complete history.' : cached ? 'Reconnect to verify the complete history.' : 'Loading the complete history…'}/></PatientProfile>
    {failures.map(([label,s]) => <p role="alert" className="notice" key={label}>{label} unavailable. {s.error?.message} <button onClick={refresh}>Retry</button></p>)}
    {cached && <p className="notice" role="status">Showing cached records.</p>}
    <section id="overview" className="record-section"><h2><HeartPulse size={21}/>Latest readings</h2>
      {newest ? <LatestCapture r={newest} historical={history.data.includes(newest) && (latest.data?.submissionId !== (newest.submissionId ?? newest.id) || newest.recordingMode === 'submitted_snapshot')}/> :
        <p className="surface section-empty">{latest.status === 'loading' || history.status === 'loading' ? 'Loading measurements…' : failures.some(([k]) => k.includes('eading') || k.includes('easurement')) ? 'Measurement history is unavailable.' : 'No sensor measurements recorded.'}</p>}</section>
    <section id="history" className="record-section"><div className="section-heading"><h2><ClipboardList size={21}/>Visit history</h2>{!pending && !failures.length && <span>{visits.length} {visits.length === 1 ? 'visit' : 'visits'}</span>}</div>
      {pending && <p className="section-empty" role="status">Loading visit history…</p>}
      {visits.map(v => <VisitCard key={v.id ?? '__unassigned__'} visit={v} speechAnchor={v === speechVisit}/>)}
      {!visits.length && !pending && !failures.length && <p className="surface section-empty">No visits recorded yet.</p>}</section>
    {!speechVisit && <section id="transcripts" className="record-section"><h2><AudioLines size={21}/>Transcription</h2><p className="surface section-empty">{speech.status === 'ready' ? 'No transcript recorded.' : speech.status === 'loading' ? 'Loading transcripts…' : 'Transcription unavailable.'}</p></section>}
    {!visits.some(v => v.session?.images.length) && <section className="record-section"><h2><FileImage size={21}/>Prescription & injury images</h2><p className="surface section-empty">{sessions.status === 'ready' ? 'No images attached to this history.' : 'Visit image references unavailable.'}</p></section>}
    <div className="record-actions"><UserRound size={15}/><span>Patient record actions</span><DeletePatientButton patient={patient}/></div>
  </>;
}
