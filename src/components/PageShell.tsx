'use client';

import { usePathname } from 'next/navigation';

export function PageShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isMeetingRoom = pathname?.startsWith('/meet/');

  if (isMeetingRoom) {
    // Full-bleed: no max-width, no padding, competing with the video call.
    return <main className="h-dvh w-full">{children}</main>;
  }

  return <main className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6">{children}</main>;
}
