'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BrandMark } from '@/components/BrandMark';
import { ThemeToggle } from '@/components/motion/ThemeToggle';

export type HeaderMode = 'landing' | 'external';

interface SiteHeaderProps {
  mode: HeaderMode;
}

const LANDING_LINKS = [
  { href: '/user-guide', label: 'User Guide' },
  { href: '/docs', label: 'Docs' },
  { href: '/app', label: 'Leaderboard' },
];

const EXTERNAL_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/user-guide', label: 'User Guide' },
  { href: '/docs', label: 'Docs' },
  { href: '/app', label: 'Leaderboard' },
];

export function SiteHeader({ mode }: SiteHeaderProps) {
  const pathname = usePathname() || '/';
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (mode !== 'landing') return;
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [mode]);

  if (mode === 'landing') {
    return (
      <header
        className={`fixed inset-x-0 top-0 z-40 w-full transition-colors duration-200 ${
          scrolled
            ? 'border-b border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-[#333333] dark:bg-black/95'
            : 'bg-transparent'
        }`}
      >
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-6 py-4">
          <Link href="/" className="shrink-0" aria-label="Fairbook Home">
            <BrandMark forceWhite={!scrolled} size="md" />
          </Link>

          <nav
            aria-label="Primary navigation"
            className={`hidden items-center gap-1 rounded-full px-2 py-1.5 md:flex ${
              scrolled
                ? 'border border-slate-200/80 bg-[#f9f9f9] dark:border-[#333333] dark:bg-[#1f1f1f]'
                : 'border border-white/25 bg-white/15 backdrop-blur-md'
            }`}
          >
            {LANDING_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  scrolled
                    ? 'text-slate-700 hover:bg-white hover:text-[#0f68cc] dark:text-[#2a8ffa] dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white'
                    : 'text-white/95 hover:bg-white/15 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2.5">
            <ThemeToggle onHero={!scrolled} />
            <Link
              href="/app"
              className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold shadow-sm transition-colors ${
                scrolled
                  ? 'bg-[#146fd6] text-white hover:bg-[#0f5bb5]'
                  : 'bg-white text-[#0f68cc] dark:text-[#2a8ffa] hover:bg-slate-50'
              }`}
            >
              Launch App
            </Link>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-[#333333]/90 dark:bg-black/95">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-6 py-4">
        <Link href="/" className="shrink-0" aria-label="Fairbook Home">
          <BrandMark size="md" />
        </Link>

        <nav aria-label="External navigation" className="hidden items-center gap-6 md:flex">
          {EXTERNAL_LINKS.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap text-sm font-medium transition-colors ${
                  active
                    ? 'text-[#0f68cc] dark:text-[#2a8ffa]'
                    : 'text-slate-600 hover:text-slate-900 dark:text-neutral-200 dark:hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2.5">
          <ThemeToggle />
          <Link
            href="/app"
            className="whitespace-nowrap rounded-full bg-[#146fd6] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0f5bb5]"
          >
            Launch App
          </Link>
        </div>
      </div>
    </header>
  );
}
