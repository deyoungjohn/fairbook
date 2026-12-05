import Link from 'next/link';
import { BrandMark } from '@/components/BrandMark';

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white text-slate-600 dark:border-[#333333] dark:bg-[#1f1f1f] dark:text-neutral-300">
      <div className="mx-auto max-w-[1200px] px-6 py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-4 space-y-4">
            <Link href="/" className="inline-flex items-center" aria-label="Fairbook Home">
              <BrandMark size="sm" />
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-slate-600 dark:text-neutral-300">
              Audit-grade FASB ASU 2023-08 / ASC 820 fair-value classification, LARV liquidity
              haircuts, and Solana Memo NAV attestation for DAO treasuries.
            </p>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
              Workspace
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/app" className="transition-colors hover:text-[#0f68cc] dark:text-[#2a8ffa] dark:hover:text-[#0f68cc] dark:text-[#2a8ffa]">
                  DAO Leaderboard
                </Link>
              </li>
              <li>
                <Link
                  href="/app/workstation"
                  className="transition-colors hover:text-[#0f68cc] dark:text-[#2a8ffa] dark:hover:text-[#0f68cc] dark:text-[#2a8ffa]"
                >
                  Treasury Workstation
                </Link>
              </li>
              <li>
                <Link
                  href="/app/verifier"
                  className="transition-colors hover:text-[#0f68cc] dark:text-[#2a8ffa] dark:hover:text-[#0f68cc] dark:text-[#2a8ffa]"
                >
                  Audit Verifier
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
              Resources
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link
                  href="/user-guide"
                  className="transition-colors hover:text-[#0f68cc] dark:text-[#2a8ffa] dark:hover:text-[#0f68cc] dark:text-[#2a8ffa]"
                >
                  User Guide
                </Link>
              </li>
              <li>
                <Link
                  href="/docs"
                  className="transition-colors hover:text-[#0f68cc] dark:text-[#2a8ffa] dark:hover:text-[#0f68cc] dark:text-[#2a8ffa]"
                >
                  Methodology &amp; API Docs
                </Link>
              </li>
              <li>
                <Link
                  href="/docs#fl-001"
                  className="transition-colors hover:text-[#0f68cc] dark:text-[#2a8ffa] dark:hover:text-[#0f68cc] dark:text-[#2a8ffa]"
                >
                  LP DEX Coverage Gate
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
              Protocol &amp; Custody
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>Zero Fund Custody (spl-memo only)</li>
              <li>CoinGecko Analyst + Helius DAS</li>
              <li>Deterministic Salted Merkle Tree</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-slate-200 pt-6 text-xs text-slate-500 dark:border-[#333333] dark:text-neutral-300 md:flex-row md:items-center md:justify-between">
          <p>
            Fairbook is an audit-preparation and valuation-analytics tool, not a CPA firm or formal
            audit opinion.
          </p>
          <p className="shrink-0">© {new Date().getFullYear()} Fairbook</p>
        </div>
      </div>
    </footer>
  );
}
