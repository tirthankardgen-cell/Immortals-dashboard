'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import IntlTelInput, { type IntlTelInputRef } from '@intl-tel-input/react/with-utils';
import 'intl-tel-input/styles';
import { ShieldCheck } from 'lucide-react';
import {
  multiFactor, PhoneAuthProvider, PhoneMultiFactorGenerator, RecaptchaVerifier, signOut,
  type MultiFactorResolver, type PhoneMultiFactorInfo, type User,
} from 'firebase/auth';
import { loginAuth } from '@/lib/staff-auth';

export type PhoneFactor = { kind: 'enroll'; user: User } | { kind: 'challenge'; resolver: MultiFactorResolver };
type Props = {
  factor: PhoneFactor;
  tenantId: string | null;
  onVerified: (user: User) => Promise<void>;
  onReturn: (message?: string) => void;
};
const messages: Record<string, string> = {
  'auth/invalid-phone-number': 'Check the country code and mobile number.',
  'auth/invalid-verification-code': 'That code did not match. Enter the six digits from your latest text.',
  'auth/code-expired': 'That code has expired. Request a new code.',
  'auth/captcha-check-failed': 'The browser verification expired. Try sending the code again.',
  'auth/invalid-app-credential': 'Browser verification could not finish. Retry with cookies and JavaScript enabled.',
  'auth/network-request-failed': 'The connection was interrupted. Reconnect and try again.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes before trying again.',
  'auth/quota-exceeded': 'SMS delivery is temporarily unavailable. Try again later or contact your administrator.',
  'auth/operation-not-allowed': 'SMS is unavailable for this number or region. Contact your administrator.',
  'auth/sms-region-not-allowed': 'SMS delivery is unavailable for this country. Contact your administrator.',
  'mfa/cancelled': 'Request cancelled. You can request a new code.',
  'mfa/browser-timeout': 'The browser check timed out. Request a new code to try again.',
};
function destination(phone?: string) {
  const last = phone?.replace(/\D/g, '').slice(-4);
  return last ? 'the phone ending in ' + last : 'your enrolled phone';
}
export default function PhoneVerification({ factor, tenantId, onVerified, onReturn }: Props) {
  const hints = factor.kind === 'challenge' ? factor.resolver.hints.filter(
    (hint): hint is PhoneMultiFactorInfo => hint.factorId === PhoneMultiFactorGenerator.FACTOR_ID,
  ) : [];
  const [hintId, setHintId] = useState(hints[0]?.uid);
  const hint = hints.find(item => item.uid === hintId);
  const [number, setNumber] = useState(''), [code, setCode] = useState('');
  const [verificationId, setVerificationId] = useState(''), [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const phoneField = useRef<IntlTelInputRef>(null), codeField = useRef<HTMLInputElement>(null);
  const captchaHost = useRef<HTMLDivElement>(null), verifier = useRef<RecaptchaVerifier | null>(null);
  const verifiedUser = useRef<User | null>(null);
  const cancelSend = useRef<(() => void) | null>(null);
  const pending = useRef(false);
  useEffect(() => () => { cancelSend.current?.(); verifier.current?.clear(); verifier.current = null; }, []);
  useEffect(() => { if (verificationId) codeField.current?.focus(); }, [verificationId]);
  useEffect(() => {
    if (!cooldown) return;
    const timer = window.setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      const key = e && typeof e === 'object' && 'code' in e ? String(e.code) : '';
      if (['auth/invalid-multi-factor-session', 'auth/multi-factor-session-expired', 'auth/requires-recent-login', 'auth/user-token-expired'].includes(key)) {
        await signOut(await loginAuth(tenantId));
        onReturn('Your verification session expired. Sign in again to continue.');
      } else if (key === 'auth/session-expired') {
        setVerificationId(''); setCode(''); setCooldown(0);
        setError('The code expired. Send a new code to continue.');
      } else {
        setError(messages[key] || (key && !key.startsWith('auth/') && e instanceof Error
          ? e.message : 'Verification could not finish. Please try again.'));
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function sendCode() {
    let phone = number;
    if (factor.kind === 'enroll' && !verificationId) {
      const field = phoneField.current?.getInstance();
      if (!field?.isValidNumber()) {
        setError('Enter a valid mobile number for the selected country.');
        phoneField.current?.getInput()?.focus();
        return;
      }
      phone = field.getNumber();
      if (cooldown && phone === number) {
        setError('Wait ' + cooldown + 's before sending another code to this number.');
        return;
      }
      setNumber(phone);
    }
    const auth = await loginAuth(tenantId);
    const options = factor.kind === 'enroll'
      ? { phoneNumber: phone, session: await multiFactor(factor.user).getSession() }
      : hint && { multiFactorHint: hint, session: factor.resolver.session };
    if (!options || !captchaHost.current) return;
    // Firebase leaves an invisible widget attached after clear(). Each send needs a fresh element.
    const element = document.createElement('div');
    captchaHost.current.replaceChildren(element);
    const current = new RecaptchaVerifier(auth, element, { size: 'invisible' });
    verifier.current = current;
    setSending(true);
    let timeout: number | undefined;
    try {
      const id = await new Promise<string>((resolve, reject) => {
        cancelSend.current = () => reject({ code: 'mfa/cancelled' });
        timeout = window.setTimeout(() => reject({ code: 'mfa/browser-timeout' }), 180_000);
        new PhoneAuthProvider(auth).verifyPhoneNumber(options, current).then(resolve, reject);
      });
      setVerificationId(id); setCode(''); setCooldown(30);
    } finally {
      window.clearTimeout(timeout); cancelSend.current = null; setSending(false);
      if (verifier.current === current) { current.clear(); verifier.current = null; }
      element.remove();
    }
  }
  async function confirmCode() {
    const assertion = PhoneMultiFactorGenerator.assertion(PhoneAuthProvider.credential(verificationId, code));
    if (factor.kind === 'challenge') {
      verifiedUser.current ??= (await factor.resolver.resolveSignIn(assertion)).user;
      await onVerified(verifiedUser.current);
    } else {
      await multiFactor(factor.user).enroll(assertion, 'Staff phone');
      await signOut(await loginAuth(tenantId));
      onReturn('Phone verified. Sign in again to complete two-step verification.');
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void run(verificationId ? confirmCode : sendCode);
  }
  const enrolled = factor.kind === 'challenge', address = destination(enrolled ? hint?.phoneNumber : number);
  const canVerify = !enrolled || Boolean(hint);
  return (
    <section className="public-form surface mfa-card" aria-labelledby="mfa-heading">
      <div className="mfa-step"><ShieldCheck size={19} aria-hidden="true" />Two-step verification
        <span>Step {verificationId ? '2' : '1'} of 2</span></div>
      <h1 id="mfa-heading">{verificationId ? 'Enter your code' : enrolled ? 'Verify your sign-in' : 'Verify your phone'}</h1>
      <p className="muted" aria-live="polite">{sending ? 'Complete the browser check if prompted to send your code.'
        : verificationId ? 'Enter the six-digit code sent to ' + address + '.'
        : enrolled ? canVerify ? 'We’ll text a sign-in code to ' + address + '.' : 'Contact your administrator to recover your verification method.'
          : 'Choose your country and enter your mobile number.'}</p>
      {canVerify && <form onSubmit={submit}>
        <fieldset disabled={busy} className="staff-fields">
          {!verificationId && !enrolled && <div className="field phone-field">
            <label htmlFor="mfa-mobile">Mobile number</label>
            <IntlTelInput ref={phoneField} initialCountry="in" countryOrder={['in']} countrySearch dropdownParent={document.body}
              separateDialCode allowedNumberTypes={null} value={number || undefined} disabled={busy}
              uiTranslations={{ searchPlaceholder: 'Search country or calling code' }}
              inputProps={{ id: 'mfa-mobile', autoComplete: 'tel', inputMode: 'tel', required: true }} />
          </div>}
          {!verificationId && hints.length > 1 && <label className="field">Verification phone
            <select value={hintId} onChange={event => setHintId(event.target.value)}>
              {hints.map(item => <option key={item.uid} value={item.uid}>{destination(item.phoneNumber)}</option>)}
            </select></label>}
          {verificationId && <label className="field">Verification code
            <input ref={codeField} className="mfa-code" autoComplete="one-time-code" inputMode="numeric"
              required pattern="[0-9]{6}" value={code} placeholder="000000"
              onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} />
          </label>}
          <button className="button primary">{busy ? 'Please wait…' : verificationId ? 'Confirm code' : 'Send verification code'}</button>
        </fieldset>
      </form>}
      {error && <p role="alert" className="notice">{error}</p>}
      <div className="mfa-actions">
        {sending && <button type="button" className="text-button" onClick={() => cancelSend.current?.()}>Cancel request</button>}
        {verificationId && <button className="text-button" type="button" disabled={busy || cooldown > 0}
          onClick={() => void run(sendCode)}>{cooldown ? 'Resend in ' + cooldown + 's' : 'Resend code'}</button>}
        {verificationId && (!enrolled || hints.length > 1) && <button className="text-button" type="button" disabled={busy}
          onClick={() => { setVerificationId(''); setCode(''); setError(''); }}>Change phone</button>}
        <button className="text-button" type="button" disabled={busy}
          onClick={() => void run(async () => { await signOut(await loginAuth(tenantId)); onReturn(); })}>Back to sign-in</button>
      </div>
      <div className="mfa-captcha" ref={captchaHost} />
    </section>
  );
}
