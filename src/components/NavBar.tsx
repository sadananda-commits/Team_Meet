'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';

const LINKS = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/meetings', label: 'Meetings' },
  { href: '/calendar', label: 'Calendar' },
];

export function NavBar() {
  const pathname = usePathname();
  const isMeetingRoom = pathname?.startsWith('/meet/');

  if (isMeetingRoom) {
    // The meeting room is full-bleed; no chrome competing with video.
    return null;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/dashboard" className="font-display text-lg font-medium tracking-tight text-ink">
          Team Meet
        </Link>
        <nav className="flex items-center gap-1">
          {LINKS.map((link) => {
            const active = pathname?.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={clsx(
                  'rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                  active ? 'bg-indigo-mist text-indigo' : 'text-slate hover:bg-indigo-mist/60 hover:text-ink'
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <Link
          href="/meetings/new"
          className="rounded-full bg-indigo px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-indigo-dim"
        >
          Create meeting
        </Link>
      </div>
    </header>
  );
}
