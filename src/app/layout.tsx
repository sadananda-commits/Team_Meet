import type { Metadata } from 'next';
import { Space_Grotesk, Inter, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';
import { NavBar } from '@/components/NavBar';
import { PageShell } from '@/components/PageShell';

const displayFont = Space_Grotesk({ subsets: ['latin'], variable: '--font-display', weight: ['500', '700'] });
const bodyFont = Inter({ subsets: ['latin'], variable: '--font-body' });
const monoFont = IBM_Plex_Mono({ subsets: ['latin'], variable: '--font-mono', weight: ['400', '500'] });

export const metadata: Metadata = {
  title: 'Team Meet',
  description: 'Recurring team calls with a stable link — no host required.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${displayFont.variable} ${bodyFont.variable} ${monoFont.variable}`}>
      <body>
        <NavBar />
        <PageShell>{children}</PageShell>
      </body>
    </html>
  );
}
