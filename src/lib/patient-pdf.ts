import pdfMake from 'pdfmake/build/pdfmake';
import type { Content, ContentText, TDocumentDefinitions } from 'pdfmake/interfaces';
import { captureLocation, careMetadata, careTitle, dateLabel, humanize, measurementRows, offsetLabel, operatorLabel, profileFields, type PatientReport, type RecordImage } from './patient-history';
import { traceGeometry, traceSvg } from './trace';

const fonts = {
  Record: ['noto-sans-latin-400-normal.woff','noto-sans-latin-700-normal.woff'],
  Bengali: ['noto-sans-bengali-bengali-400-normal.woff'],
  Hindi: ['noto-sans-devanagari-devanagari-400-normal.woff'],
};
function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('File read failed'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
}
let loadedFonts: Promise<void> | undefined;
async function loadFonts() {
  const files = await Promise.all(Object.values(fonts).flat().map(async name => {
    const response = await fetch('/report-fonts/' + name);
    if (!response.ok) throw new Error('Report font unavailable');
    return [name, (await dataUrl(await response.blob())).split(',')[1]];
  }));
  pdfMake.addVirtualFileSystem(Object.fromEntries(files));
  pdfMake.addFonts(Object.fromEntries(Object.entries(fonts).map(([family,[normal,bold]]) =>
    [family,{ normal, bold: bold ?? normal, italics: normal, bolditalics: bold ?? normal }])));
}
// PDFKit shapes each script run with the corresponding locally bundled Noto face.
function words(value: string): ContentText[] {
  const parts = value.match(/[\u0980-\u09ff][\u0980-\u09ff\u200c\u200d]*|[\u0900-\u097f][\u0900-\u097f\u200c\u200d]*|[^\u0900-\u09ff]+/gu) ?? [];
  return parts.map(part => ({ text: part, font: /[\u0980-\u09ff]/u.test(part[0]) ? 'Bengali' : /[\u0900-\u097f]/u.test(part[0]) ? 'Hindi' : 'Record' }));
}
const paragraph = (value: string, style?: string): ContentText => ({ text: words(value), style });
const meta = (parts: (string | false | null | undefined)[]) => paragraph(parts.filter(Boolean).join('  ·  '), 'meta');
const label = (value: string) => paragraph(value, 'subheading');
const tableLayout = { hLineWidth: () => 0.4, vLineWidth: () => 0, hLineColor: () => '#d5e1e0',
  paddingLeft: () => 5, paddingRight: () => 5, paddingTop: () => 4, paddingBottom: () => 4 };
async function reportImage(image: RecordImage): Promise<Content> {
  try {
    const response = await fetch(image.url, { referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error();
    const bitmap = await createImageBitmap(await response.blob());
    const factor = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * factor)); canvas.height = Math.max(1, Math.round(bitmap.height * factor));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error();
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
    return { stack: [paragraph(image.label, 'subheading'), { image: canvas.toDataURL('image/jpeg', 0.9), fit: [380, 210] },
      meta([operatorLabel(image.operator), image.at !== null && dateLabel(image.at)])], unbreakable: true };
  } catch {
    return { stack: [label(image.label), { text: 'Image could not be embedded. Open the original image reference.', link: new URL(image.url, location.href).href, color: '#006d67' },
      meta([operatorLabel(image.operator), image.at !== null && dateLabel(image.at)])] };
  }
}

export async function downloadReport(report: PatientReport) {
  loadedFonts ??= loadFonts().catch(error => { loadedFonts = undefined; throw error; });
  await loadedFonts;
  const { patient, visits, preview } = report, generated = Date.now();
  const content: Content[] = [paragraph('Patient history', 'title'), paragraph(patient.name, 'person'),
    meta([preview && 'Fictional preview record', 'Generated ' + dateLabel(generated)]),
    { table: { widths: [110,'*'], body: profileFields(patient).map(([k,v]) => [paragraph(k,'key'),paragraph(v)]) }, layout: tableLayout }];
  if (patient.photo) content.push(await reportImage({ url: patient.photo, label: 'Patient photograph', at: null, operator: patient.photoOperator }));
  if (report.profileChanges?.length) {
    content.push(paragraph('Profile changes', 'section'));
    for (const change of report.profileChanges) content.push(meta([dateLabel(change.at), operatorLabel(change.operator), change.fields.map(humanize).join(', ')]));
  }
  content.push(paragraph('Visit history', 'section'));
  if (!visits.length) content.push(paragraph('No visits recorded.'));
  for (const visit of visits) {
    const session = visit.session;
    content.push(label(visit.id ? dateLabel(session?.startedAt ?? visit.at) : 'Session unrecorded'),
      meta([visit.id && 'Session ' + visit.id, session?.deviceId, session?.mode, session?.endedAt != null && 'Ended ' + dateLabel(session.endedAt)]));
    for (const entry of visit.care) {
      const noteId = 'care-note-' + content.length;
      content.push({ ...label(careTitle(entry)), id: noteId + '-heading' },
        meta([dateLabel(entry.at), 'Event ' + entry.id, entry.deviceId]),
        { ...paragraph(entry.text), id: noteId },
        meta([careMetadata(entry), entry.receivedAt != null && 'Gateway received ' + dateLabel(entry.receivedAt), entry.uploadedAt != null && 'Uploaded ' + dateLabel(entry.uploadedAt)]));
    }
    if (!visit.readings.length) content.push(paragraph('No sensor measurements recorded for this visit.', 'meta'));
    for (const r of visit.readings) {
      content.push(label('Measurement capture'), meta([dateLabel(r.capturedAt), operatorLabel(r.operator), r.submissionId ?? r.id, r.deviceId, r.recordingMode]),
        paragraph('Recorded GPS location · ' + captureLocation(r), 'meta'),
        meta(['Gateway received ' + dateLabel(r.receivedAt), 'Uploaded ' + dateLabel(r.uploadedAt), r.radioSession && 'Radio session ' + r.radioSession,
          r.sequence != null && 'Sequence ' + r.sequence]));
      const rows = measurementRows(r);
      if (rows.length) content.push({ table: { headerRows: 1, widths: [85,105,75,'*'],
        body: [[...['Source','Field','Reading','Quality / source time'].map(s => ({ text: s, style: 'th', fillColor: '#e1f5f2' }))],
          ...rows.map(row => [row.sensor,row.label === 'Estimated SpO₂' ? 'Estimated SpO2' : row.label,row.value + (row.unit ? ' ' + row.unit : ''),[row.status,row.sourceTime].filter(Boolean).join(' · ')].map(v => paragraph(v)))] }, layout: tableLayout });
      else content.push(paragraph('No sensor values supplied.', 'meta'));
      for (const kind of ['ecg','pulse'] as const) {
        const wave = r.waveforms[kind];
        if (!wave) continue;
        const plot = traceGeometry(wave,kind), title = kind === 'ecg' ? 'ECG rhythm strip' : 'Optical pulse waveform';
        const strip: Content[] = [label(title)];
        if (plot) strip.push({ svg: traceSvg(plot, kind), width: 503 },
          { columns: [{ text: '−8 s' },{ text: '−4 s', alignment: 'center' },{ text: 'Capture (0 s)', alignment: 'right' }], style: 'meta' },
          meta(['Amplitude ' + plot.low + ' to ' + plot.high + ' ' + wave.unit, 'Major grid 0.2 s × ' + plot.step + ' ' + wave.unit, wave.status]));
        else strip.push(meta([wave.clear ? 'Trace cleared at capture.' : 'No waveform samples available.',wave.status]));
        content.push({ stack: strip, unbreakable: true });
      }
    }
    for (const item of visit.transcripts) {
      content.push(label('Transcription'), meta(['Transcript ' + item.id, operatorLabel(item.operator), item.language, item.deviceId, item.model, item.version, item.diarization, item.review, item.quality]),
        meta(['Start ' + dateLabel(item.startedAt), item.endedAt != null && 'End ' + dateLabel(item.endedAt),
          item.receivedAt != null && 'Gateway received ' + dateLabel(item.receivedAt), item.uploadedAt != null && 'Uploaded ' + dateLabel(item.uploadedAt)]));
      if (item.fullText) content.push(paragraph(item.fullText));
      for (const segment of item.segments)
        content.push(meta([segment.speakerId, segment.startMs === null ? 'Time unrecorded' : offsetLabel(segment.startMs) + ' – ' + offsetLabel(segment.endMs), segment.quality]), paragraph(segment.text));
      if (!item.fullText && !item.segments.length) content.push(paragraph('No transcript text supplied.'));
    }
    for (const im of visit.images) content.push(await reportImage(im));
  }
  const record = await dataUrl(new Blob([JSON.stringify(report)], { type: 'application/json' }));
  const definition: TDocumentDefinitions = { info: { title: 'AMAR Clinical patient history', author: 'AMAR Connect' },
    pageSize: 'A4', pageMargins: [46,52,46,48], defaultStyle: { font: 'Record', fontSize: 9, color: '#1e2225', lineHeight: 1.16 },
    // Start each care decision with its heading, while letting a long note flow onto later pages.
    pageBreakBefore: (node, page) => Boolean(node.id?.endsWith('-heading') &&
      !page.getFollowingNodesOnPage().some(next => next.id === node.id?.slice(0, -'-heading'.length))),
    header: { text: 'AMAR Clinical   /   Automated Medical Assessment & Recording', margin: [46,22,46,0], fontSize: 8, bold: true, color: '#006d67' },
    footer: (page,total) => ({ columns: [paragraph((preview ? 'PREVIEW   ·   ' : '') + (patient.displayId ?? patient.id)), { text: page + ' / ' + total, alignment: 'right' }],
      margin: [46,13,46,0], fontSize: 8, color: '#526468' }),
    styles: { title: { fontSize: 26, bold: true }, person: { fontSize: 17, margin: [0,3,0,2] },
      section: { fontSize: 17, bold: true, margin: [0,16,0,4] }, subheading: { fontSize: 11, bold: true, margin: [0,9,0,4] },
      meta: { fontSize: 8, color: '#526468', margin: [0,2,0,4] }, key: { bold: true }, th: { bold: true, fontSize: 8 } },
    files: { record: { src: record, name: 'patient-history.json', description: 'Patient record including capture-time waveform samples and units' } }, content };
  await pdfMake.createPdf(definition).download('AMAR-' + patient.id.replace(/[^\w.-]/g, '_') + '-history.pdf');
}
