'use client';
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  createUserWithEmailAndPassword,
  getMultiFactorResolver,
  GoogleAuthProvider,
  multiFactor,
  PhoneAuthProvider,
  PhoneMultiFactorGenerator,
  RecaptchaVerifier,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type MultiFactorResolver,
  type User,
  type MultiFactorError,
} from 'firebase/auth';
import { loginAuth } from '@/lib/staff-auth';
import { privateDestination, roleNames, type Role, type Staff } from '@/lib/staff';
import { staffRequest } from '@/lib/staff-client';
const watchHash = (fn: () => void) => {
  window.addEventListener('hashchange', fn);
  return () => window.removeEventListener('hashchange', fn);
};
function errorCode(e: unknown) {
  return e && typeof e === 'object' && 'code' in e ? String(e.code) : '';
}
export function StaffLogin({ tenantId }: { tenantId: string | null }) {
  const query = useSearchParams(),
    invite = useSyncExternalStore(
      watchHash,
      () => new URLSearchParams(location.hash.slice(1)).get('invite') || ' ',
      () => ' ',
    ).trim();
  const [step, setStep] = useState<
    'credentials' | 'email' | 'enroll' | 'challenge' | 'code' | 'profile' | 'recovery'
  >('credentials');
  const [existing, setExisting] = useState(false),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [phone, setPhone] = useState(''),
    [code, setCode] = useState('');
  const [profile, setProfile] = useState({ name: '', specialty: '', registration: '', council: '' }),
    [role, setRole] = useState<Role>('doctor');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [note, setNote] = useState('');
  const [showInvitation, setShowInvitation] = useState(false),
    [invitationLink, setInvitationLink] = useState('');
  const user = useRef<User | null>(null),
    challenge = useRef<MultiFactorResolver | null>(null),
    verification = useRef(''),
    verifier = useRef<RecaptchaVerifier | null>(null);
  useEffect(() => () => verifier.current?.clear(), []);
  function resetCaptcha() {
    verifier.current?.clear();
    verifier.current = null;
  }
  async function enter(u: User) {
    user.current = u;
    if (!u.emailVerified) {
      setStep('email');
      return;
    }
    try {
      const { staff } = await staffRequest<{ staff: Staff }>('/api/staff/session', {
        idToken: await u.getIdToken(true),
        invite,
        ...profile,
      });
      await signOut(await loginAuth(tenantId));
      setPassword('');
      location.replace(
        staff.status === 'pending' ? '/dashboard/profile' : privateDestination(query.get('next')),
      );
    } catch (e) {
      if (errorCode(e) === 'mfa_required') {
        setStep('enroll');
        return;
      }
      if (invite && errorCode(e) === 'invalid' && !profile.name) {
        const check = await staffRequest<{ role: Role }>('/api/staff/session', {
          action: 'invitation', email: u.email, invite,
        });
        setRole(check.role);
        setStep('profile');
        return;
      }
      throw e;
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const google = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'google';
    setBusy(true);
    setError('');
    setNote('');
    try {
      const auth = await loginAuth(tenantId);
      if (step === 'recovery') {
        await sendPasswordResetEmail(auth, email);
        setNote('If this email has a staff sign-in, check the inbox for recovery instructions.');
        setStep('credentials');
      } else if (step === 'credentials') {
        if (invite && !google && !existing) {
          const check = await staffRequest<{ role: Role }>('/api/staff/session', {
            action: 'invitation',
            email,
            invite,
          });
          setRole(check.role);
        }
        try {
          const provider = new GoogleAuthProvider();
          provider.setCustomParameters({ prompt: 'select_account' });
          const credential = google
            ? await signInWithPopup(auth, provider)
            : invite && !existing
              ? await createUserWithEmailAndPassword(auth, email, password)
              : await signInWithEmailAndPassword(auth, email, password);
          if (!credential.user.emailVerified && invite && !existing && !google) {
            await sendEmailVerification(credential.user);
            setNote('Check your inbox for the verification link.');
          }
          await enter(credential.user);
        } catch (e) {
          if (errorCode(e) !== 'auth/multi-factor-auth-required') throw e;
          challenge.current = getMultiFactorResolver(auth, e as MultiFactorError);
          setStep('challenge');
        }
      } else if (step === 'email') {
        if (!user.current) throw Error('Sign in again.');
        await user.current.reload();
        if (!user.current.emailVerified)
          throw Error('The work email has not been verified yet. Open the link in your inbox.');
        await enter(user.current);
      } else if (step === 'enroll' || step === 'challenge') {
        resetCaptcha();
        verifier.current = new RecaptchaVerifier(auth, 'staff-recaptcha', { size: 'invisible' });
        const resolver = challenge.current,
          hint = resolver?.hints.find((h) => h.factorId === PhoneMultiFactorGenerator.FACTOR_ID);
        if (step === 'challenge' && !hint)
          throw Error('No supported phone factor is available. Contact your administrator.');
        const options =
          step === 'challenge' && resolver && hint
            ? { multiFactorHint: hint, session: resolver.session }
            : { phoneNumber: phone, session: await multiFactor(user.current!).getSession() };
        verification.current = await new PhoneAuthProvider(auth).verifyPhoneNumber(
          options,
          verifier.current,
        );
        setCode('');
        setStep('code');
        setNote('Enter the verification code sent to the registered phone.');
      } else if (step === 'code') {
        const assertion = PhoneMultiFactorGenerator.assertion(
          PhoneAuthProvider.credential(verification.current, code),
        );
        if (challenge.current) {
          const result = await challenge.current.resolveSignIn(assertion);
          challenge.current = null;
          await enter(result.user);
        } else {
          await multiFactor(user.current!).enroll(assertion, 'Staff phone');
          await signOut(auth);
          user.current = null;
          setExisting(true);
          setStep('credentials');
          setNote('Phone enrolled. Sign in again to verify your second factor.');
        }
        resetCaptcha();
      } else if (step === 'profile') {
        if (!user.current) throw Error('Sign in again.');
        await enter(user.current);
      }
    } catch (e) {
      const failure = errorCode(e);
      if (failure.startsWith('auth/')) {
        const messages: Record<string, string> = {
          'auth/invalid-credential': 'The email or password could not be verified.',
          'auth/weak-password': 'Use a longer password.',
          'auth/email-already-in-use':
            'This email already has a sign-in. Choose “Use my existing sign-in”.',
          'auth/invalid-verification-code': 'The verification code was not accepted.',
          'auth/popup-blocked': 'Allow the Google sign-in window and try again.',
          'auth/popup-closed-by-user': 'The sign-in window was closed. You can try again.',
          'auth/unauthorized-domain': 'This website domain needs to be configured for staff sign-in.',
          'auth/too-many-requests': 'Too many attempts. Try again later.',
          'auth/operation-not-allowed':
            'The sign-in provider is awaiting setup. Contact the administrator.',
        };
        setError(
          messages[failure] || 'Firebase could not complete this sign-in step. Please try again.',
        );
      } else setError(e instanceof Error ? e.message : 'Sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  const title =
    step === 'recovery'
      ? 'Recover your sign-in'
      : step === 'profile'
        ? 'Create your ' + (role === 'doctor' ? 'doctor profile' : 'staff profile')
        : step === 'email'
          ? 'Verify your work email'
          : ['enroll', 'challenge', 'code'].includes(step)
            ? 'Verify your phone'
            : invite && !existing
              ? 'Accept your staff invitation'
              : 'Staff sign-in';
  return (
    <section className="public-form surface">
      <h1>{title}</h1>
      <p className="muted">
        {step === 'profile'
          ? roleNames[role] + ' · Professional details'
          : step === 'enroll'
            ? 'Add a phone number with country code for two-step verification.'
            : step === 'challenge'
              ? 'Send a one-time code to your enrolled phone.'
              : step === 'email'
                ? 'Open the verification link in your inbox, then continue here.'
                : step === 'recovery'
                  ? 'Enter the work email associated with your account.'
                  : step === 'credentials'
                    ? 'Use the work email on your staff invitation.'
                    : ''}
      </p>
      <form onSubmit={submit}>
        <fieldset disabled={busy} className="staff-fields">
          {(step === 'credentials' || step === 'recovery') && (
            <label className="field">
              Work email
              <input
                autoComplete="username"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          )}
          {step === 'credentials' && (
            <label className="field">
              Password
              <input
                type="password"
                autoComplete={invite && !existing ? 'new-password' : 'current-password'}
                required
                minLength={invite && !existing ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )}
          {step === 'enroll' && (
            <label className="field">
              Phone with country code
              <input
                type="tel"
                autoComplete="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>
          )}
          {step === 'code' && (
            <label className="field">
              Verification code
              <input
                autoComplete="one-time-code"
                inputMode="numeric"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
          )}
          {step === 'profile' && (
            <ProfileFields value={profile} doctor={role === 'doctor'} change={setProfile} />
          )}
          <button className="button primary">
            {busy
              ? 'Working…'
              : step === 'recovery'
                ? 'Send recovery email'
                : step === 'profile'
                  ? 'Create profile'
                  : step === 'enroll' || step === 'challenge'
                    ? 'Send verification code'
                    : step === 'code'
                      ? 'Confirm code'
                      : step === 'email'
                        ? 'I verified my email'
                        : invite && !existing
                          ? 'Create invited account'
                          : 'Sign in'}
          </button>
          {step === 'credentials' && (
            <button type="submit" value="google" formNoValidate className="button">
              Continue with Google
            </button>
          )}
        </fieldset>
      </form>
      <div id="staff-recaptcha" />
      {step === 'credentials' && (
        <div className="form-actions">
          {invite && (
            <button
              className="text-button"
              onClick={() => {
                setExisting(!existing);
                setError('');
              }}
            >
              {existing ? 'Create invited account' : 'Use my existing sign-in'}
            </button>
          )}
          <button
            className="text-button"
            onClick={() => {
              setStep('recovery');
              setError('');
            }}
          >
            Forgot password?
          </button>
        </div>
      )}
      {step === 'credentials' && !invite && (
        <details
          className="invitation-help"
          open={showInvitation}
          onToggle={(e) => setShowInvitation(e.currentTarget.open)}
        >
          <summary>Create an invited staff profile</summary>
          <p>
            Ask your clinic administrator for a personal invitation. Doctors will enter their specialty
            and medical registration details for review.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              try {
                const url = new URL(invitationLink.trim()),
                  token = new URLSearchParams(url.hash.slice(1)).get('invite');
                if (
                  url.origin !== location.origin ||
                  url.pathname !== '/login' ||
                  !token ||
                  !/^[A-Za-z0-9_-]{43}$/.test(token)
                )
                  throw Error();
                setError('');
                setShowInvitation(false);
                setInvitationLink('');
                setExisting(false);
                location.hash = 'invite=' + token;
              } catch {
                setError('Paste the invitation link issued for this website.');
              }
            }}
          >
            <label className="field">
              Invitation link
              <input
                type="url"
                required
                autoComplete="off"
                value={invitationLink}
                onChange={(e) => setInvitationLink(e.target.value)}
              />
            </label>
            <button className="button">Open invitation</button>
          </form>
        </details>
      )}
      {step === 'email' && (
        <button
          className="text-button"
          disabled={busy}
          onClick={async () => {
            try {
              if (user.current) await sendEmailVerification(user.current);
              setNote('Verification email sent.');
            } catch {
              setError('Could not resend the email. Try again shortly.');
            }
          }}
        >
          Resend verification email
        </button>
      )}
      {step === 'recovery' && (
        <button className="text-button" onClick={() => setStep('credentials')}>
          Back to sign-in
        </button>
      )}
      {note && (
        <p role="status" className="save-status">
          {note}
        </p>
      )}
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
    </section>
  );
}
export function ProfileFields({
  value,
  doctor,
  change,
}: {
  value: { name: string; specialty: string; registration: string; council: string };
  doctor: boolean;
  change: (v: typeof value) => void;
}) {
  const fields = [
    ['name', 'Full name'],
    ...(doctor
      ? [
          ['specialty', 'Specialty'],
          ['registration', 'Medical registration number'],
          ['council', 'Registration authority or medical council'],
        ]
      : []),
  ] as [keyof typeof value, string][];
  return (
    <>
      {fields.map(([id, label]) => (
        <label className="field" key={id}>
          {label}
          <input
            required
            maxLength={['name', 'registration'].includes(id) ? 80 : 120}
            value={value[id]}
            onChange={(e) => change({ ...value, [id]: e.target.value })}
          />
        </label>
      ))}
    </>
  );
}
