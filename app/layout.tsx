import type { Metadata } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import './globals.css';

// Fonts are self-hosted from app/fonts (variable woff2 files from Google Fonts) so the build
// never depends on fetching Google Fonts, which intermittently broke Vercel builds.
const inter = localFont({
  src: './fonts/inter-latin-var.woff2',
  weight: '100 900',
  variable: '--font-inter',
  display: 'swap',
});

// Used only while the app is in Hindi. preload: false so it is never fetched for English pages or the login page.
const devanagari = localFont({
  src: './fonts/noto-sans-devanagari-var.woff2',
  weight: '400 600',
  variable: '--font-devanagari',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  title: { default: 'Label Chunariya IMS', template: '%s · Label Chunariya IMS' },
  description: 'Inventory and production admin for a kurta and kurti factory.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" className={`${inter.variable} ${devanagari.variable}`}>
      <body>{children}</body>
    </html>
  );
}
