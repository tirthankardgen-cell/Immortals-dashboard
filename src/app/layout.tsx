import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/manrope';
import './globals.css';
import { SITE_URL } from '@/lib/site-metadata';
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Immortals | Field health screening', template: '%s | Immortals' },
  description: 'Portable offline-first health screening and patient monitoring.',
  applicationName: 'Immortals',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', apple: '/apple-icon.png' },
};
export const viewport: Viewport = { themeColor: '#132b2c', colorScheme: 'light' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
