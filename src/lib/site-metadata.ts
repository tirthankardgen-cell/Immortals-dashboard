import type { Metadata } from 'next';

export const SITE_URL = 'https://immortals-dashboard.vercel.app';
export const PROJECT_NAME = 'AMAR — Automated Medical Assessment & Recording';
export const PLATFORM_NAME = 'AMAR Connect';
export const THEME_COLOR = '#1e2225';
export const SITE_DESCRIPTION = 'Portable, offline-first field screening with recorded vitals, ECG and patient histories for authorized clinical review.';
export function pageMetadata(title: string, description: string, path: string): Metadata {
  const socialTitle = `${title} | ${PLATFORM_NAME}`;
  const image = { url: '/social-preview.png', width: 1200, height: 630,
    alt: PROJECT_NAME };
  return { title: { absolute: socialTitle }, description, alternates: { canonical: path },
    openGraph: { type: 'website', locale: 'en_IN', siteName: PLATFORM_NAME, title: socialTitle,
      description, url: path, images: [image] },
    twitter: { card: 'summary_large_image', title: socialTitle, description, images: [image] } };
}
