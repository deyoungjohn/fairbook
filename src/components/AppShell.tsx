import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#f9f9f9] text-slate-900 dark:bg-[#0b0f17] dark:text-slate-100">
      <SiteHeader mode="app" />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-6 py-10">{children}</main>
      <SiteFooter />
    </div>
  );
}
