'use client';
import { useRef, useState, type FormEvent } from 'react';
import { ImagePlus } from 'lucide-react';
import { imageTypes, maxImageBytes, uploadPatientImage, type ImageKind } from '@/lib/patient-images';
import { dateLabel, type Visit } from '@/lib/patient-history';
import { useWorkspace } from './workspace-provider';

type Props = { patientId: string; portrait?: boolean; hasPhoto?: boolean; visits?: Visit[]; onSaved: () => void };
export function PatientImageUpload({ patientId, portrait, hasPhoto, visits = [], onSaved }: Props) {
  const { preview, online } = useWorkspace(), [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [error, setError] = useState('');
  const uploadId = useRef(''), title = portrait ? (hasPhoto ? 'Replace patient photo' : 'Add patient photo') : 'Add visit image';
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || preview) return;
    const data = new FormData(event.currentTarget), file = data.get('image');
    setError('');
    if (!online) { setError('Reconnect to upload this image.'); return; }
    if (!(file instanceof File) || !imageTypes.includes(file.type) || !file.size || file.size > maxImageBytes) {
      setError('Choose a JPEG, PNG or WebP image up to 8 MB.'); return;
    }
    setBusy(true);
    try {
      // Check that the selected file decodes before replacing an existing portrait.
      const bitmap = await createImageBitmap(file).catch(() => { throw Error('This file could not be opened as an image.'); });
      bitmap.close();
      uploadId.current ||= crypto.randomUUID();
      const captured = String(data.get('captured') || '');
      await uploadPatientImage(patientId, uploadId.current, file, { kind: portrait ? 'portrait' : data.get('kind') as ImageKind,
        sessionId: String(data.get('session') || '') || null, caption: String(data.get('caption') || ''),
        at: captured ? new Date(captured).toISOString() : '', operator: String(data.get('operator') || '') });
      setOpen(false); setMessage('Image saved.'); onSaved();
    } catch (cause) {
      setError(cause instanceof Error && !('code' in cause) ? cause.message : 'Could not save this image. Check the connection and try again.');
    } finally { setBusy(false); }
  }
  if (!open) return <div className="upload-action"><button className="button" disabled={preview} title={preview ? 'Fictional preview record' : undefined}
    onClick={() => { setError(''); setMessage(''); uploadId.current = ''; setOpen(true); }}><ImagePlus size={16}/>{title}</button>
    {message && <span className="save-status" role="status">{message}</span>}</div>;
  return <form className="surface profile-form image-form" onSubmit={submit} onChange={() => { uploadId.current = ''; }}><h3>{title}</h3>
    <fieldset disabled={busy} className="profile-inputs">
      {!portrait && <>
        <label className="field">Image type<select name="kind"><option value="prescription">Prescription</option><option value="injury">Injury</option></select></label>
        <label className="field">Visit<select name="session"><option value="">Session unrecorded</option>{visits.filter(v => v.id).map(v =>
          <option key={v.id} value={v.id!}>{dateLabel(v.session?.startedAt ?? v.at)} · {v.id}</option>)}</select></label>
        <label className="field">Caption (optional)<input name="caption" maxLength={200}/></label>
        <label className="field">Image capture time (optional)<input name="captured" type="datetime-local"/></label>
      </>}
      <label className="field">Uploading operator<input required name="operator" maxLength={80}/></label>
      <label className="field wide">Image file<input required name="image" type="file" accept={imageTypes.join(',')}/><small>JPEG, PNG or WebP · up to 8 MB</small></label>
    </fieldset>
    {error && <p className="notice" role="alert">{error}</p>}
    <div className="form-actions"><button type="button" className="button" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
      <button className="button primary" disabled={busy}>{busy ? 'Uploading…' : 'Upload image'}</button></div>
  </form>;
}
