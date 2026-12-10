import { redirect } from 'next/navigation';
import { PublicHome } from '@/components/public-site';
import { pageMetadata, SITE_DESCRIPTION } from '@/lib/site-metadata';
export const metadata = pageMetadata('Field health screening', SITE_DESCRIPTION, '/');
export default async function Home({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  if ((await searchParams).view === 'preview') redirect('/demo');
  return <PublicHome />;
}
