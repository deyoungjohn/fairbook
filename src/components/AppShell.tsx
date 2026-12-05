'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { BrandMark } from '@/components/BrandMark';
import { ThemeToggle } from '@/components/motion/ThemeToggle';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { WalletHeaderButton } from '@/components/WalletProvider';

const WORKSPACE_NAV = [
  {
    href: '/app',
    label: 'Home',
    exact: true,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    ),
  },
  {
    href: '/app/workstation',
    label: 'Workstation',
    exact: false,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4">
        <path d="M3 3v18h18" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M7 14l4-4 4 3 5-6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    href: '/app/verifier',
    label: 'Audit Verifier',
    exact: false,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4">
        <path
          d="M12 3l7 3v5c0 5-3.2 8.7-7 10-3.8-1.3-7-5-7-10V6l7-3z"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
];

const RESOURCE_NAV = [
  {
    href: '/user-guide',
    label: 'User Guide',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" strokeLinecap="round" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    ),
  },
  {
    href: '/docs',
    label: 'Documentation',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M8 13h8M8 17h5" strokeLinecap="round" />
      </svg>
    ),
  },
];

export interface AppShellProps {
  title?: string;
  subtitle?: string;
  children: ReactNode;
}

export function AppShell({ title, subtitle, children }: AppShellProps) {
  const pathname = usePathname() || '/app';
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2 pt-1">
          <Link href="/" className="shrink-0" aria-label="Fairbook Home">
            <BrandMark size="sm" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-neutral-300 dark:hover:bg-[#2a2a2a] lg:hidden"
          >
            ✕
          </button>
        </div>

        <div className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-400">
            Workspace
          </p>
          <nav aria-label="Workspace navigation" className="space-y-1">
            {WORKSPACE_NAV.map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href) ||
                  (item.href === '/app/workstation' && pathname.startsWith('/treasury')) ||
                  (item.href === '/app/verifier' && pathname.startsWith('/verify'));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#146fd6] text-white shadow-sm'
                      : 'text-slate-700 hover:bg-[#f5f8ff] hover:text-slate-900 dark:text-neutral-200 dark:hover:bg-[#2a2a2a] dark:hover:text-white'
                  }`}
                >
                  <span className={active ? 'text-white' : 'text-slate-600 dark:text-neutral-400'}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-400">
            Resources
          </p>
          <nav aria-label="Resource navigation" className="space-y-1">
            {RESOURCE_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-[#f5f8ff] hover:text-slate-900 dark:text-neutral-200 dark:hover:bg-[#2a2a2a] dark:hover:text-white"
              >
                <span className="text-slate-600 dark:text-neutral-400">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>
        </div>
      </div>

      <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-[#333333]">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-medium text-slate-600 dark:text-neutral-300">Theme</span>
          <ThemeToggle />
        </div>
        <p className="px-1 text-[11px] leading-snug text-slate-600 dark:text-neutral-400">
          Audit-preparation analytics only, not a CPA firm or formal audit opinion.
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f9f9f9] text-slate-900 dark:bg-black dark:text-slate-100 lg:flex">
      {/* Desktop Fixed SaaS Sidebar (#0d0d11 on #000000 jet black canvas) */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white dark:lg:border-[#2e2e2e] dark:lg:bg-[#0d0d11]">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Trigger (only visible below lg) */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 dark:border-[#2e2e2e] dark:bg-[#0d0d11] lg:hidden">
        <Link href="/" aria-label="Fairbook Home">
          <BrandMark size="sm" />
        </Link>
        <div className="flex items-center gap-2">
          <WalletHeaderButton />
          <GlassButton
            type="button"
            size="sm"
            tempo="quick"
            onClick={() => setMobileOpen(true)}
            aria-label="Open sidebar menu"
            className="text-slate-800 dark:text-white"
          >
            Menu
          </GlassButton>
        </div>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-white shadow-xl dark:bg-[#0d0d11]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main App Content Area: Page Heading & Connect Wallet Pill on the Exact Same Top Line */}
      <main className="min-w-0 flex-1 px-5 py-5 sm:px-8 lg:px-10 lg:py-6">
        <div className="mx-auto w-full max-w-[1160px]">
          <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              {title && (
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="mt-1 text-sm text-slate-600 dark:text-neutral-300">{subtitle}</p>
              )}
            </div>
            <div className="hidden shrink-0 items-center lg:flex">
              <WalletHeaderButton />
            </div>
          </header>
          {children}
        </div>
      </main>
    </div>
  );
}
