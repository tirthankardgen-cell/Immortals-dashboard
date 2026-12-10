import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePatient, normalizeReading, normalizeTranscript } from '../src/lib/model.ts';
import { buildVisits, measurementRows, normalizeCare, normalizeSession, hasMeasurements } from '../src/lib/patient-history.ts';
import { traceGeometry } from '../src/lib/trace.ts';
import { validatePatientInput } from '../src/lib/patient-profile.ts';

test('complete report retains old, partial, unassigned and transcript-only visits', () => {
  const history = Array.from({ length: 57 }, (_,i) => normalizeReading('a','id-' + i,{
    patient_id:'a', reading_id:'id-' + i, monitoring_session_id:'s', timestamp:1000+i,
    sensors:{mlx:{values:{object_c:i === 0 ? null : i},status:'bench'}},
  })!);
  const latest = { ...history[56],id:'latest' };
  const speech = normalizeTranscript('a','speech',{monitoring_session_id:'voice',segments:[{text:'বাংলা हिन्दी',start_ms:0,end_ms:3000}]})!;
  const note = normalizeCare('a','pending',{category:'treatment_not_done',text:'Deferred'})!;
  const visits = buildVisits('a', [], history, latest, [speech], [note]);
  assert.equal(visits.length,3);
  assert.equal(visits.find(v => v.id === 's')?.readings.length,57);
  assert.equal(visits.find(v => v.id === 'voice')?.transcripts[0].segments[0].text,'বাংলা हिन्दी');
  assert.equal(visits.find(v => v.id === null)?.care[0].category,'treatment_not_done');
  assert.equal(hasMeasurements(history[0]),false);
  assert.equal(measurementRows(history[0])[0].value,'Unavailable');
});
test('scale units, source time, raw pressure and the provisional rate retain their meaning', () => {
  const r = normalizeReading('a','r',{module3:{weight:{value:0,unit:'kg',status:'ready',observed_at:12345},height:{value:null,status:'needs_mount',unit:'mm'}},
    module1:{pressure:{values:{raw:0},status:'Raw bench counts only'}},sensors:{ecg:{values:{candidate_bpm:50},status:'Noisy'}}})!;
  const rows=measurementRows(r);
  assert.equal(rows.find(v=>v.label==='Weight')?.value,'0');
  assert.equal(rows.find(v=>v.label==='Weight')?.unit,'kg');
  assert.equal(rows.find(v=>v.label==='Height')?.value,'Unavailable');
  assert.equal(rows.find(v=>v.label==='Raw pressure counts')?.value,'0');
  assert.equal(r.sensors.weight?.capturedAt,12345);
  assert.ok(rows.find(v=>v.label.includes('unreliable')));
});
test('an invalid sample breaks a trace even inside the normal inter-sample interval', () => {
  const r=normalizeReading('a','r',{waveforms:{ecg:{time_offset_ms:[-48,-40,-32,-24,-16],values:[1,2,null,4,5]}}})!;
  assert.equal((traceGeometry(r.waveforms.ecg,'ecg')!.path.match(/M/g)??[]).length,2);
  const dropped = { times:[-64,-56,-48,-40,-24,-16,-8,0], values:[1,2,1,2,1,2,1,2], unit:'mV', clear:false };
  assert.equal((traceGeometry(dropped,'ecg')!.path.match(/M/g)??[]).length,2);
});
test('patient and session references stay scoped and an old tab note appears once', () => {
  assert.equal(normalizeCare('a','c',{patient_id:'b',text:'invalid'}),null);
  assert.equal(normalizeSession('a','s',{monitoring_session_id:'other'}),null);
  const capture=normalizeReading('a','c',{monitoring_session_id:'s',module2:{kind:'note',data:{text:'Operator note'}}})!;
  const canonical=normalizeCare('a','c',{monitoring_session_id:'s',category:'note',text:'Operator note'})!;
  for (const entries of [[],[canonical]]) {
    const [v]=buildVisits('a',[],[capture],null,[],entries);
    assert.equal(v.care.length,1); assert.equal(v.readings.length,0);
  }
});
test('mobile registration stores digits as text and prior profiles remain readable', () => {
  assert.equal(validatePatientInput({name:'Sample',age:20,sex:'Other',mobile_number:' +1 (202) 555-0143 '}).mobile_number,'+12025550143');
  assert.throws(()=>validatePatientInput({name:'Sample',age:20,sex:'Other',mobile_number:'123 abc'}));
  assert.equal(normalizePatient('a',{profile_details:{contact:'Reception'}}).mobile,null);
  assert.equal(normalizePatient('a',{profile_details:{photo_url:'javascript:alert(1)'}}).photo,null);
});
