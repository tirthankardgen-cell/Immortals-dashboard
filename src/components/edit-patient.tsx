'use client';
import { useState, type FormEvent } from 'react';
import type { Patient } from '@/lib/model';
import { editableProfile, fieldLimits, profileLabels, savePatientDetails, type ProfileField } from '@/lib/patient-edit';
import { PATIENT_SEXES } from '@/lib/patient-profile';
import { useWorkspace } from './workspace-provider';

export function EditPatientForm({ patient, close }: { patient: Patient; close: (saved: boolean) => void }) {
  const { online, preview } = useWorkspace();
  const [initial] = useState(() => editableProfile(patient)), [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [operator, setOperator] = useState('');
  const change = (field: ProfileField, value: string) => setDraft(previous => ({ ...previous, [field]: value }));
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || preview) return;
    if (!online) { setError('Reconnect to save patient details.'); return; }
    setBusy(true); setError('');
    try { await savePatientDetails(patient.id, initial, draft, operator); close(true); }
    catch (cause) {
      setError(cause instanceof Error && !('code' in cause) ? cause.message : 'Could not save these changes. Check the connection and try again.');
      setBusy(false);
    }
  }
  return <form className="surface profile-form" onSubmit={submit}>
    <fieldset disabled={busy} className="profile-inputs">
      {(Object.keys(profileLabels) as ProfileField[]).map(field => <div className={'field' + (field === 'notes' ? ' wide' : '')} key={field}>
        <label htmlFor={'edit-' + field}>{profileLabels[field]}</label>
        {field === 'sex' ? <select id="edit-sex" value={draft.sex} onChange={e => change('sex', e.target.value)}>
          <option value="" disabled>Select an option</option>
          {initial.sex && !PATIENT_SEXES.some(value => value === initial.sex) && <option>{initial.sex}</option>}
          {PATIENT_SEXES.map(value => <option key={value}>{value}</option>)}</select>
        : field === 'notes' ? <textarea id="edit-notes" rows={3} maxLength={fieldLimits.notes} value={draft.notes} onChange={e => change('notes', e.target.value)}/>
        : <input id={'edit-' + field} type={field === 'age' ? 'number' : field === 'mobile_number' ? 'tel' : 'text'}
            required={field === 'name'} min={field === 'age' ? 0 : undefined} max={field === 'age' ? 130 : undefined}
            maxLength={field === 'age' ? undefined : fieldLimits[field]} value={draft[field]} onChange={e => change(field, e.target.value)}/>}
      </div>)}
      <label className="field">Editing operator<input required maxLength={80} value={operator} onChange={e => setOperator(e.target.value)}/></label>
    </fieldset>
    {error && <p className="notice" role="alert">{error}</p>}
    <div className="form-actions"><button className="button" type="button" disabled={busy} onClick={() => close(false)}>Cancel</button>
      <button className="button primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></div>
  </form>;
}
