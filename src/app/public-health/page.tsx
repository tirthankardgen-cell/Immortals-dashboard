import Link from 'next/link';
import { PublicSite } from '@/components/public-site';
import { pageMetadata } from '@/lib/site-metadata';

export const metadata = pageMetadata('AMAR Public Health', 'Portal for government health departments.', '/public-health');

export default function PublicHealth() {
  return (
    <PublicSite>
      <section className="public-article">
        <h1>AMAR Public Health</h1>
        <p>Government health departments can explore how a screening visit moves from the field to clinical review. Department sign-in and reporting are planned.</p>
        <div className="hero-actions">
          <Link className="button primary" href="/how-it-works">Explore the screening workflow</Link>
          <Link className="text-button" href="/contact">Department enquiries</Link>
        </div>
      </section>
    </PublicSite>
  );
}
