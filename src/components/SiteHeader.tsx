'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BrandMark } from '@/components/BrandMark';
import { ThemeToggle } from '@/components/motion/ThemeToggle';
import { WalletHeaderButton } from '@/components/WalletProvider';

export type HeaderMode = 'landing' | 'external' | 'app';

interface SiteHeaderProps {
  mode: HeaderMode;
}

const EXTERNAL_LINKS = [
  { href: '/#features', label: 'Features' },
  { href: '/user-guide', label: 'User Guide' },
  { href: '/docs', label: 'Docs' },
  { href: '/app', label: 'Leaderboard' },
];

const APP_LINKS = [
  { href: '/app', label: 'App Home', exact: true },
  { href: '/app/workstation', label: 'Workstation', exact: false },
  { href: '/app/verifier', label: 'Verifier', exact: false },
];

export function SiteHeader({ mode }: SiteHeaderProps) {
  const pathname = usePathname() || '/';

  if (mode === 'landing') {
    return (
      <header className="relative z-20 w-full">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-6 py-5">
          <Link href="/" className="shrink-0" aria-label="Fairbook Home">
            <BrandMark forceWhite size="md" />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2 py-1.5 backdrop-blur-md md:flex"
          >
            {EXTERNAL_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium text-white/95 transition-colors hover:bg-white/15 hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2.5">
            <ThemeToggle onHero />
            <Link
              href="/app"
              className="whitespace-nowrap rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#057bfc] shadow-sm transition-colors hover:bg-slate-50"
            >
              Launch App
            </Link>
          </div>
        </div>
      </header>
    );
  }

  if (mode === 'external') {
    return (
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/90 dark:bg-[#0f1522]/90">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-6 py-4">
          <Link href="/" className="shrink-0" aria-label="Fairbook Home">
            <BrandMark size="md" />
          </Link>

          <nav aria-label="External navigation" className="hidden items-center gap-6 md:flex">
            {[
              { href: '/', label: 'Home' },
              { href: '/user-guide', label: 'User Guide' },
              { href: '/docs', label: 'Docs' },
              { href: '/app', label: 'App' },
            ].map((item) => {
              const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap text-sm font-medium transition-colors ${
                    active
                      ? 'text-[#057bfc] dark:text-[#60a5fa]'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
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
              className="whitespace-nowrap rounded-full bg-[#057bfc] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#2467fd]"
            >
              Open App
            </Link>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-slate-800/90 dark:bg-[#0f1522]/95">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-6 py-3.5">
        <div className="flex items-center gap-6">
          <Link href="/" className="shrink-0" aria-label="Fairbook Home">
            <BrandMark size="sm" />
          </Link>

          <nav aria-label="App workspace navigation" className="hidden items-center gap-1 md:flex">
            {APP_LINKS.map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href) ||
                  (item.href === '/app/workstation' && pathname.startsWith('/treasury')) ||
                  (item.href === '/app/verifier' && pathname.startsWith('/verify'));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#f5f8ff] text-[#057bfc] ring-1 ring-[#057bfc]/20 dark:bg-[#161f31] dark:text-[#60a5fa] dark:ring-[#3b93ff]/30'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <div className="hidden items-center gap-4 pr-2 text-sm text-slate-500 dark:text-slate-400 lg:flex">
            <Link
              href="/user-guide"
              className="whitespace-nowrap transition-colors hover:text-slate-900 dark:hover:text-white"
            >
              Guide
            </Link>
            <Link
              href="/docs"
              className="whitespace-nowrap transition-colors hover:text-slate-900 dark:hover:text-white"
            >
              Docs
            </Link>
          </div>
          <ThemeToggle />
          <WalletHeaderButton />
        </div>
      </div>
    </header>
  );
}
