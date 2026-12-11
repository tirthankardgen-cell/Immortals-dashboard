'use client';
import { useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { Stethoscope, Tablet } from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  getMultiFactorResolver,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
  type MultiFactorError,
} from 'firebase/auth';
import { loginAuth } from '@/lib/staff-auth';
import { loginTitles, privateDestination, roleNames, type Role, type Staff } from '@/lib/staff';
import { staffRequest } from '@/lib/staff-client';
import type { PhoneFactor } from './phone-verification';
const PhoneVerification = dynamic(() => import('./phone-verification'), {
  ssr: false, loading: () => <p role="status" className="public-form surface">Opening phone verification…</p>,
});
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
    'credentials' | 'email' | 'profile' | 'recovery' | 'invitation'
  >('credentials');
  const requested = query.get('role');
  const destination = privateDestination(query.get('next'));
  const portal: Role = requested === 'admin' || (!requested && destination.startsWith('/dashboard/admin'))
    ? 'super_admin'
    : requested === 'operator' || (!requested && destination.startsWith('/dashboard/operations'))
      ? 'device_operator' : 'doctor';
  const [existing, setExisting] = useState(false),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState('');
  const [profile, setProfile] = useState({ name: '', specialty: '', registration: '', council: '' }),
    [role, setRole] = useState<Role>('doctor');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [note, setNote] = useState('');
  const [invitationLink, setInvitationLink] = useState('');
  const user = useRef<User | null>(null);
  const [factor, setFactor] = useState<PhoneFactor | null>(null);
  function choosePortal(value: 'doctor' | 'operator' | 'admin') {
    const url = new URL(location.href);
    url.searchParams.set('role', value);
    window.history.replaceState(null, '', url);
    setPassword('');
    setError('');
    setNote('');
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
        ...(!invite && { loginRole: portal }),
        ...profile,
      });
      await signOut(await loginAuth(tenantId));
      setPassword('');
      location.replace(
        staff.status === 'pending' ? '/dashboard/profile' : destination,
      );
    } catch (e) {
      if (errorCode(e) === 'mfa_required') {
        setFactor({ kind: 'enroll', user: u });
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
          setFactor({ kind: 'challenge', resolver: getMultiFactorResolver(auth, e as MultiFactorError) });
        }
      } else if (step === 'email') {
        if (!user.current) throw Error('Sign in again.');
        await user.current.reload();
        if (!user.current.emailVerified)
          throw Error('The work email has not been verified yet. Open the link in your inbox.');
        await enter(user.current);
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
  if (factor) {
    return <PhoneVerification factor={factor} tenantId={tenantId}
      onVerified={async verified => { await enter(verified); setFactor(null); }}
      onReturn={message => {
        user.current = null; setFactor(null); setStep('credentials'); setExisting(true);
        setError(''); setPassword(''); setNote(message || '');
      }} />;
  }
  const title = step === 'invitation' ? 'Open your invitation' : step === 'recovery'
      ? 'Recover your sign-in'
      : step === 'profile'
        ? 'Create your ' + (role === 'doctor' ? 'doctor profile' : 'staff profile')
        : step === 'email'
          ? 'Verify your work email'
          : invite ? (existing ? 'Continue with your invitation' : 'Accept your staff invitation') : loginTitles[portal];
  return (
    <section className={'public-form surface' + (step === 'credentials' && !invite ? ' login-credentials' : '')}
      aria-labelledby="login-heading">
      {step === 'credentials' && !invite && (
        <div className="login-roles" role="group" aria-label="Login type">
          <button type="button" disabled={busy} aria-pressed={portal === 'doctor'} onClick={() => choosePortal('doctor')}>
            <Stethoscope size={18} aria-hidden="true" /> Doctor
          </button>
          <button type="button" disabled={busy} aria-pressed={portal === 'device_operator'} onClick={() => choosePortal('operator')}>
            <Tablet size={18} aria-hidden="true" /> Operator
          </button>
        </div>
      )}
      <h1 id="login-heading">{title}</h1>
      <p className="muted" role={step === 'credentials' && note ? 'status' : undefined}>
        {step === 'credentials' && note ? note : step === 'invitation' ? 'Paste the invitation from your clinic administrator.' : step === 'profile'
          ? roleNames[role] + ' · Professional details'
          : step === 'email'
                ? 'Open the verification link in your inbox, then continue here.'
                : step === 'recovery'
                  ? 'Enter the work email associated with your account.'
                  : step === 'credentials'
                    ? invite ? 'Use the work email on your invitation.'
                      : portal === 'doctor' ? 'Review patient visits and clinical reports.'
                      : portal === 'device_operator' ? 'Manage patient intake and assigned devices.'
                      : 'Manage clinics, staff and patient access.'
                    : ''}
      </p>
      {step !== 'invitation' && <form onSubmit={submit}>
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
                  : step === 'email'
                        ? 'I verified my email'
                        : invite && !existing
                          ? 'Create invited account'
                          : 'Sign in'}
          </button>
          {step === 'credentials' && (
            <button type="submit" value="google" formNoValidate className="button google-sign-in">
              <Image src="/google-g.png" alt="" width={20} height={20} />
              Continue with Google
            </button>
          )}
        </fieldset>
      </form>}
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
          {!invite && <button className="text-button" disabled={busy} onClick={() => {
            setError(''); setNote(''); setStep('invitation');
          }}>Use an invitation</button>}
          <button disabled={busy}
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
      {step === 'credentials' && !invite && portal !== 'super_admin' && (
        <button className="text-button login-admin" disabled={busy} onClick={() => choosePortal('admin')}>
          Administrator login
        </button>
      )}
      {step === 'invitation' && (
          <form className="invitation-form"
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
                setStep('credentials');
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
      {(step === 'recovery' || step === 'invitation') && (
        <button className="text-button" onClick={() => { setError(''); setNote(''); setStep('credentials'); }}>
          Back to sign-in
        </button>
      )}
      {note && step !== 'credentials' && (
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
