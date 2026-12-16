import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import type { ReactNode } from 'react';
import { HindiScriptLayer } from '@/components/hindi-script-layer';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Kurta IMS', template: '%s · Kurta IMS' },
  description: 'Inventory and production admin for a kurta and kurti factory.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" className={inter.variable}>
      <body>
        {children}
        <HindiScriptLayer />
      </body>
    </html>
  );
}
