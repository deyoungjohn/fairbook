import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';

export const metadata: Metadata = {
  title: 'Documentation — Fairbook',
  description:
    'Technical specification for Fairbook ASC 820 / LARV valuation, CoinGecko Analyst endpoints, FL-001 DEX gate, and Solana Memo salted Merkle proofs.',
};

const ENDPOINTS = [
  {
    endpoint: '/onchain/networks/solana/tokens/multi/{addresses}',
    purpose: 'Batch Solana SPL token spot prices, 24h volume, and reserve USD',
    ttl: '60s',
  },
  {
    endpoint: '/coins/markets',
    purpose: 'Canonical reference spot prices for major liquid assets (SOL, USDC)',
    ttl: '60s',
  },
  {
    endpoint: '/onchain/networks/solana/tokens/{mint}/pools',
    purpose: 'Principal-market DEX pool discovery and liquidity depth ranking',
    ttl: '300s',
  },
  {
    endpoint: '/onchain/networks/solana/pools/{pool}/trades?include_anomalous=true',
    purpose: 'Wash-trade and anomalous-volume screening for ASC 820 Level 1 vs. Level 2',
    ttl: '300s',
  },
  {
    endpoint: '/coins/{id}/market_chart/range',
    purpose: 'Historical timestamped pricing for LP cost-basis lots and NYSE closes',
    ttl: '3600s',
  },
  {
    endpoint: '/companies/public_treasury/{coin}',
    purpose: 'Public corporate treasury benchmarks (Solana & Bitcoin) on the Leaderboard',
    ttl: '1800s',
  },
];

export default function DocsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#f9f9f9] text-slate-900 dark:bg-black dark:text-slate-100">
      <SiteHeader mode="external" />

      <main className="mx-auto w-full max-w-[1040px] flex-1 px-6 py-14">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-[42px]">
            Technical{' '}
            <span className="font-serif italic font-normal text-[#0f68cc] dark:text-[#2a8ffa]">
              Documentation
            </span>
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-neutral-300">
            Valuation formulas, CoinGecko Analyst data contracts, LP cost-basis guardrails, and the
            Solana Memo salted Merkle attestation format.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Sticky TOC */}
          <aside className="lg:col-span-3">
            <nav
              aria-label="Documentation sections"
              className="sticky top-24 space-y-1.5 rounded-2xl border border-slate-200/80 bg-white p-4 text-sm dark:border-[#333333] dark:bg-[#1f1f1f]"
            >
              <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                On this page
              </p>
              {[
                { href: '#methodology', label: 'ASC 820 & LARV' },
                { href: '#endpoints', label: 'CoinGecko Analyst Map' },
                { href: '#fl-001', label: 'FL-001 LP DEX Gate' },
                { href: '#equities', label: 'Off-Hours Equities' },
                { href: '#merkle-memo', label: 'Merkle & Memo Schema' },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="block rounded-xl px-2.5 py-1.5 text-slate-600 transition-colors hover:bg-[#f5f8ff] hover:text-[#0f68cc] dark:text-[#2a8ffa] dark:text-neutral-200 dark:hover:bg-[#161f31] dark:hover:text-[#0f68cc] dark:text-[#2a8ffa]"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          </aside>

          {/* Main Doc Content */}
          <div className="lg:col-span-9 space-y-8">
            <section
              id="methodology"
              className="scroll-mt-24 rounded-3xl border border-slate-200/80 bg-white p-7 shadow-sm dark:border-[#333333] dark:bg-[#1f1f1f]"
            >
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                1. ASC 820 Classification &amp; LARV Formula
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-neutral-200">
                Fairbook evaluates every SPL token position against its principal market on Solana
                using CoinGecko Analyst pool liquidity and anomalous-trade ratios:
              </p>
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl bg-[#f5f8ff] p-4 dark:bg-[#171717]">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Level 1</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-neutral-200">
                    Unrestricted liquid tokens with active principal-market depth and low
                    anomalous-trade ratio.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#f5f8ff] p-4 dark:bg-[#171717]">
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">Level 2</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-neutral-200">
                    Thinly traded assets, elevated anomalous volume, or contractually locked tokens
                    requiring observable DLOM adjustments.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#f5f8ff] p-4 dark:bg-[#171717]">
                  <p className="text-xs font-semibold text-rose-700 dark:text-rose-400">Level 3</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-neutral-200">
                    Positions with no active observable DEX pool or unpriced illiquid holdings.
                  </p>
                </div>
              </div>
              <div className="mt-5 rounded-2xl border border-slate-200 bg-[#f9f9f9] p-4 text-xs text-slate-800 dark:border-[#333333] dark:bg-black dark:text-slate-200">
                LARV = SpotValue × (1 − SlippageHaircut) × (1 − LockedDLOM)
              </div>
            </section>

            <section
              id="endpoints"
              className="scroll-mt-24 rounded-3xl border border-slate-200/80 bg-white p-7 shadow-sm dark:border-[#333333] dark:bg-[#1f1f1f]"
            >
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                2. CoinGecko Analyst Endpoint Map &amp; SQLite Cache
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-neutral-200">
                All external market requests are proxied server-side with `x-cg-pro-api-key` and
                cached in SQLite (`better-sqlite3`) to keep rate-limit usage predictable and
                workstation loads fast.
              </p>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-[#333333] dark:text-neutral-300">
                      <th className="pb-2.5 pr-4 font-semibold">Endpoint</th>
                      <th className="pb-2.5 pr-4 font-semibold">Role</th>
                      <th className="pb-2.5 font-semibold text-right">Cache TTL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#2e2e2e]/80">
                    {ENDPOINTS.map((row) => (
                      <tr key={row.endpoint}>
                        <td className="py-3 pr-4 font-mono text-[11px] text-[#0f68cc] dark:text-[#2a8ffa]">
                          {row.endpoint}
                        </td>
                        <td className="py-3 pr-4 text-slate-600 dark:text-neutral-200">{row.purpose}</td>
                        <td className="py-3 text-right tabular-nums text-slate-500 dark:text-neutral-300">
                          {row.ttl}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section
              id="fl-001"
              className="scroll-mt-24 rounded-3xl border border-slate-200/80 bg-white p-7 shadow-sm dark:border-[#333333] dark:bg-[#1f1f1f]"
            >
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                3. FL-001 Strict LP DEX &amp; Date Gate
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-neutral-200">
                Helius Enhanced Transactions cover standard Solana LP events reliably for verified
                Raydium, Orca, and Meteora programs. Under guardrail <span className="font-semibold">FL-001</span>,
                the LP reconciler strictly gates unsupported DEX programs or out-of-window events
                and labels them as <span className="">UNSUPPORTED_DEX</span> rather than
                producing silent zero-basis entries.
              </p>
            </section>

            <section
              id="equities"
              className="scroll-mt-24 rounded-3xl border border-slate-200/80 bg-white p-7 shadow-sm dark:border-[#333333] dark:bg-[#1f1f1f]"
            >
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                4. Off-Hours Tokenized Equities (TSLAx, SPYx)
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-neutral-200">
                When a treasury holds tokenized US equities on Solana, Fairbook checks the NYSE
                trading calendar (America/New_York). Outside regular market hours or on US holidays,
                the Workstation highlights the off-hours condition and allows instant switching
                between last NYSE official close and live 24/7 DEX spot price.
              </p>
            </section>

            <section
              id="merkle-memo"
              className="scroll-mt-24 rounded-3xl border border-slate-200/80 bg-white p-7 shadow-sm dark:border-[#333333] dark:bg-[#1f1f1f]"
            >
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                5. Salted Merkle Tree &amp; Solana Memo Wire Protocol
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-neutral-200">
                Each treasury line item is canonicalized and hashed with a per-leaf random salt via
                Web Crypto SHA-256. The resulting root is serialized into a compact `spl-memo`
                payload (`FAIRBOOK_NAV_V1`) that stays well under Solana’s 566-byte memo limit:
              </p>
              <pre className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-[#f9f9f9] p-4 font-mono text-xs text-slate-800 dark:border-[#333333] dark:bg-black dark:text-slate-200">
{`FAIRBOOK_NAV_V1|wallet=<base58>|asOf=<ISO8601>|spot=<usd>|larv=<usd>|root=<64-hex-sha256>`}
              </pre>
              <div className="mt-5">
                <Link
                  href="/app/verifier"
                  className="inline-flex rounded-full bg-[#146fd6] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0f5bb5]"
                >
                  Test Verification in App →
                </Link>
              </div>
            </section>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
