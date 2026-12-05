import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';

export const metadata: Metadata = {
  title: 'User Guide — Fairbook',
  description:
    'Step-by-step guide to inspecting Solana DAO treasuries, computing LARV haircuts, reconciling LP cost basis, and verifying Solana Memo proofs.',
};

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Benchmark DAOs on the App Home Leaderboard',
    href: '/app',
    cta: 'Open App Home',
    body: 'Start on the public Spot-vs.-LARV Leaderboard to compare 12 major Solana DAO treasuries alongside CoinGecko Public Treasuries corporate benchmarks. Paste any Solana wallet address into the search bar to open its live valuation workstation.',
    tips: [
      'Sort by Headline Spot, Realizable LARV, or Haircut % to spot illiquid governance overhangs.',
      'Use Copy Insight Card to share a formatted Spot-vs.-LARV governance snapshot.',
    ],
  },
  {
    step: '02',
    title: 'Run Live What-If Toggles in the Treasury Workstation',
    href: '/app/workstation',
    cta: 'Open Workstation',
    body: 'The Workstation classifies each holding into ASC 820 Level 1, 2, or 3 and plots the Spot-to-LARV waterfall. Toggle locked-token DLOM assumptions or off-hours NYSE equity close pricing—recomputation completes client-side in under 50ms.',
    tips: [
      'Click any asset row to inspect its principal-market pool depth and anomalous-trade screen.',
      'Switch between FIFO and Weighted Average in the LP Cost-Basis tab.',
    ],
  },
  {
    step: '03',
    title: 'Review LP Cost-Basis & FL-001 Coverage Flags',
    href: '/app/workstation',
    cta: 'Inspect LP Table',
    body: 'Fairbook reconciles LP deposits and withdrawals on supported Raydium, Orca, and Meteora pools within verified date bounds. If a treasury holds positions on unsupported DEXs, Fairbook surfaces an explicit coverage badge rather than silently fabricating cost basis.',
    tips: [
      'Verify the covered vs. gated pool count before finalizing quarter-end tax schedules.',
      'Download the GAAP/IFRS CSV, canonical JSON Proof, or printable PDF workpaper directly.',
    ],
  },
  {
    step: '04',
    title: 'Attest NAV on Solana Mainnet (Zero Custody)',
    href: '/app/workstation',
    cta: 'Connect Wallet in App',
    body: 'Connect Phantom, Solflare, or Backpack in the Workstation to publish a deterministic salted Merkle root of your treasury snapshot using Solana’s read-only Memo program (spl-memo). No funds move and no token approvals are requested.',
    tips: [
      'Save the downloaded JSON Proof file alongside your transaction signature.',
      'Only the Merkle root and compact header fields are written on-chain—raw line-item salts stay private in your JSON Proof.',
    ],
  },
  {
    step: '05',
    title: 'Verify Any Proof with the 1-Byte Tamper Simulator',
    href: '/app/verifier',
    cta: 'Open Verifier',
    body: 'Open the Verifier with any Solana Mainnet Memo transaction signature (or use the built-in demo proof) and upload the matching JSON Proof. Fairbook recomputes the SHA-256 salted Merkle root in your browser and lets auditors flip a single byte to confirm immediate mismatch detection.',
    tips: [
      'Try the built-in 1-Byte Tamper button on /app/verifier to demonstrate cryptographic integrity to stakeholders.',
    ],
  },
];

export default function UserGuidePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#f9f9f9] text-slate-900 dark:bg-black dark:text-slate-100">
      <SiteHeader mode="external" />

      <main className="mx-auto w-full max-w-[1000px] flex-1 px-6 py-14">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-[42px]">
            Fairbook{' '}
            <span className="font-serif italic font-normal text-[#0f68cc] dark:text-[#2a8ffa]">
              User Guide
            </span>
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-neutral-300">
            A practical walkthrough for DAO treasury stewards, finance leads, and external auditors
            preparing FASB ASU 2023-08 / ASC 820 fair-value schedules on Solana.
          </p>
        </div>

        <div className="mt-12 space-y-6">
          {WORKFLOW_STEPS.map((item) => (
            <article
              key={item.step}
              className="rounded-3xl border border-slate-200/80 bg-white p-7 shadow-sm dark:border-[#333333] dark:bg-[#0d0d11]"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#f5f8ff] text-sm font-bold text-[#0f68cc] dark:text-[#2a8ffa] dark:bg-[#141419] text-[#0f68cc] dark:text-[#2a8ffa]">
                    {item.step}
                  </span>
                  <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                    {item.title}
                  </h2>
                </div>
                <Link
                  href={item.href}
                  className="rounded-full border border-slate-200 bg-[#f9f9f9] px-4 py-1.5 text-xs font-semibold text-[#0f68cc] dark:text-[#2a8ffa] transition-colors hover:border-[#2a8ffa] dark:border-[#333333] dark:bg-[#141419] text-[#0f68cc] dark:text-[#2a8ffa]"
                >
                  {item.cta} →
                </Link>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-neutral-200">
                {item.body}
              </p>

              <ul className="mt-4 space-y-1.5 rounded-2xl bg-[#f5f8ff] p-4 text-xs text-slate-700 dark:bg-[#141419] dark:text-neutral-200">
                {item.tips.map((tip) => (
                  <li key={tip}>• {tip}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-[#146fd6] to-[#0f5bb5] p-7 text-white">
          <div>
            <h2 className="text-xl font-semibold">Need the underlying formulas and API contracts?</h2>
            <p className="mt-1 text-sm text-white/90">
              Inspect the CoinGecko Analyst endpoint map, LARV math, and Solana Memo specification.
            </p>
          </div>
          <Link
            href="/docs"
            className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#0f68cc] dark:text-[#2a8ffa] transition-colors hover:bg-slate-50"
          >
            Read Technical Docs
          </Link>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
