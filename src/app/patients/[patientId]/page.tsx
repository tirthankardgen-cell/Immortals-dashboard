import { redirect } from 'next/navigation';
export const metadata = { title: 'Patient record', robots: { index: false, follow: false } };
export default async function Legacy({
  params,
  searchParams,
}: {
  params: Promise<{ patientId: string }>;
  searchParams: Promise<{ view?: string; section?: string }>;
}) {
  const { patientId } = await params,
    { view, section } = await searchParams;
  redirect(
    (view === 'preview' ? '/demo' : '/dashboard') +
      '/patients/' +
      encodeURIComponent(patientId) +
      (section ? '?section=' + encodeURIComponent(section) : ''),
  );
}
