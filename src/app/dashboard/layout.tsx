export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Staff workspace',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
};
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
