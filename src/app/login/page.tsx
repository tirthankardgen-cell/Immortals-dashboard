import { Suspense } from 'react';
import { StaffLogin } from '@/components/staff-login';
import { PublicSite } from '@/components/public-site';
import Link from 'next/link';
import { staffSignInAvailable } from '@/server/firebase';
export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Doctor and operator login',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
};
export default function Login() {
  return (
    <PublicSite loginPage>
      <div className="login-wrap">
        {staffSignInAvailable() ? (
          <Suspense fallback={<p>Opening staff sign-in…</p>}>
            <StaffLogin tenantId={process.env.STAFF_AUTH_TENANT_ID || null} />
          </Suspense>
        ) : (
          <section className="public-form surface">
            <h1>Doctor and operator login</h1>
            <p>
              Staff onboarding is awaiting configuration. Your clinic administrator will provide an
              invitation when it opens.
            </p>
            <Link href="/demo" className="button">
              Explore the fictional demo
            </Link>
          </section>
        )}
      </div>
    </PublicSite>
  );
}
