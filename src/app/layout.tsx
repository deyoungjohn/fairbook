import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Fairbook — Solana Treasury ASC 820 & LARV Analytics',
  description:
    'Audit-grade FASB ASU 2023-08 / ASC 820 fair-value classification, Liquidity-Adjusted Realizable Value (LARV) haircuts, and Solana Memo NAV attestation.',
};

const DEFAULT_WORKSTATION_ADDRESS = 'Du3Ysj1wKbxPKkuPPnvzQLQh8oMSVifs3jGZjJWXFmHN';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#0b0f17] text-slate-100 antialiased">
        <header className="border-b border-slate-800 bg-[#0f1522]/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link href="/" className="flex items-center gap-3">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-sm font-bold text-emerald-400 ring-1 ring-emerald-500/30">
                FB
              </span>
              <span className="text-lg font-semibold tracking-tight text-white">Fairbook</span>
            </Link>
            <nav className="flex items-center gap-6 text-sm text-slate-300">
              <Link href="/" className="hover:text-white transition">
                Leaderboard
              </Link>
              <Link
                href={`/treasury/${DEFAULT_WORKSTATION_ADDRESS}`}
                className="hover:text-white transition"
              >
                Workstation
              </Link>
              <span
                className="cursor-default text-slate-500"
                title="Public Memo Verifier activates in Phase 5"
              >
                Verifier (Phase 5)
              </span>
            </nav>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">{children}</main>

        <footer className="border-t border-slate-800 bg-[#0f1522] py-6 text-center text-xs text-slate-400">
          <p>
            Fairbook is an audit-preparation and valuation-analytics tool, not a CPA firm or formal
            audit opinion.
          </p>
        </footer>
      </body>
    </html>
  );
}
