'use client';

import Link from 'next/link';
import { useState } from 'react';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';

const PARTNERS: Array<{ first: string; second: string; style: string }> = [
  { first: 'Coin', second: 'Gecko', style: 'tracking-tight' },
  { first: 'Gecko', second: 'Terminal', style: 'tracking-tight' },
  { first: 'HELIUS', second: '', style: 'tracking-[0.18em] uppercase text-xs' },
  { first: 'SOLANA', second: '', style: 'tracking-[0.22em] uppercase text-xs' },
  { first: 'Marinade', second: '.finance', style: 'tracking-tight' },
  { first: 'JUPITER', second: '', style: 'tracking-[0.16em] uppercase text-xs' },
  { first: 'JITO', second: 'NETWORK', style: 'tracking-[0.14em] uppercase text-xs' },
];

const VALUE_PROPS = [
  {
    title: 'FASB ASU 2023-08 Ready',
    description:
      'Classifies every Solana token into ASC 820 Level 1, 2, or 3 using live pool depth and anomalous-trade screening.',
    featured: false,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-5 w-5">
        <path d="M9 11l3 3L22 4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: 'Realizable LARV Haircuts',
    description:
      'Separates headline Spot TVL from Liquidity-Adjusted Realizable Value by modeling DEX exit slippage and unlock locks.',
    featured: true,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-5 w-5">
        <path d="M3 3v18h18" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M7 15l4-4 4 3 5-7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    title: 'Strict LP Cost Basis',
    description:
      'Reconciles FIFO and Weighted Average LP lots on supported pools while gating unsupported DEXs with explicit flags.',
    featured: false,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-5 w-5">
        <path d="M12 2L2 7l10 5 10-5-10-5z" strokeLinejoin="round" />
        <path d="M2 17l10 5 10-5M2 12l10 5 10-5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    title: 'On-Chain Memo Proof',
    description:
      'Publishes a salted Merkle root via read-only spl-memo with zero fund custody for instant 1-byte tamper detection.',
    featured: false,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-5 w-5">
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

type IntegrationTab = 'All' | 'Pricing' | 'On-Chain' | 'Accounting' | 'Attestation';

const INTEGRATION_RAIL: {
  name: string;
  category: Exclude<IntegrationTab, 'All'>;
  kind: 'wordmark' | 'image' | 'csv' | 'memo';
  label?: string;
  src?: string;
}[] = [
  { name: 'CoinGecko', category: 'Pricing', kind: 'wordmark', label: 'CG' },
  { name: 'GeckoTerminal', category: 'Pricing', kind: 'wordmark', label: 'GT' },
  { name: 'Helius DAS', category: 'On-Chain', kind: 'wordmark', label: 'HL' },
  { name: 'Solana RPC', category: 'On-Chain', kind: 'image', src: '/icons/tokens/sol.svg' },
  { name: 'GAAP CSV', category: 'Accounting', kind: 'csv' },
  { name: 'SPL Memo', category: 'Attestation', kind: 'memo' },
];

function IntegrationBadge({ item }: { item: (typeof INTEGRATION_RAIL)[number] }) {
  if (item.kind === 'image' && item.src) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img src={item.src} alt={item.name} className="h-6 w-6 object-contain" />
    );
  }
  if (item.kind === 'csv') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-5 w-5 text-[#0f68cc] dark:text-[#2a8ffa]">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M8 13h8M8 17h5" strokeLinecap="round" />
      </svg>
    );
  }
  if (item.kind === 'memo') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-5 w-5 text-[#0f68cc] dark:text-[#2a8ffa]">
        <path d="M12 3l7 3v5c0 5-3.2 8.7-7 10-3.8-1.3-7-5-7-10V6l7-3z" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <span className="text-xs font-extrabold tracking-tight text-slate-800 dark:text-white">
      {item.label}
    </span>
  );
}

const FAQS = [
  {
    q: 'Does Fairbook ever custody funds or request token transfer approvals?',
    a: 'No. Fairbook is strictly read-only for valuation and uses the Solana Memo program (spl-memo) exclusively for optional NAV root attestation. It never requests token transfers or program spending authority.',
  },
  {
    q: 'How is LARV different from standard Spot TVL?',
    a: 'Spot TVL multiplies token balance by headline spot price regardless of pool depth or lockups. LARV deducts simulated DEX exit slippage and Discounts for Lack of Marketability (DLOM) for locked or vesting allocations.',
  },
  {
    q: 'What happens when a wallet holds LP tokens from an unsupported DEX?',
    a: 'Under the FL-001 DEX coverage gate, Fairbook computes automated FIFO and Weighted Average basis on verified Raydium, Orca, and Meteora pools within supported date bounds. Unsupported LP positions are flagged explicitly rather than silently estimated.',
  },
  {
    q: 'How does Fairbook handle tokenized equities like TSLAx or SPYx on weekends?',
    a: 'Tokenized equities follow NYSE market hours. Outside regular market hours or on US holidays, Fairbook flags the off-hours state and lets auditors toggle between last NYSE close and 24/7 DEX spot price.',
  },
  {
    q: 'Is Fairbook a CPA firm or formal audit opinion?',
    a: 'No. Fairbook is an audit-preparation and valuation-analytics workstation built to produce structured ASC 820 workpapers and verifiable cryptographic proofs for finance teams and independent auditors.',
  },
];

export function LandingPage() {
  const [activeTab, setActiveTab] = useState<IntegrationTab>('All');
  const [roadmapMode, setRoadmapMode] = useState<'p1' | 'p2'>('p1');
  const [openFaq, setOpenFaq] = useState<number>(0);

  const leftIntegrations = INTEGRATION_RAIL.slice(0, 3);
  const rightIntegrations = INTEGRATION_RAIL.slice(3, 6);

  return (
    <div className="min-h-screen bg-[#f9f9f9] text-slate-900 dark:bg-black dark:text-slate-100">
      <SiteHeader mode="landing" />

      {/* SECTION 1: Full-Bleed Azure-Sky Hero (Vibrant #2a8ffa in BOTH Light & Dark Mode) */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#2a8ffa] via-[#2a8ffa] to-[#f9f9f9] pt-28 pb-24 dark:from-[#2a8ffa] dark:via-[#2a8ffa] dark:to-black">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(ellipse_at_20%_25%,rgba(255,255,255,0.22),transparent_55%),radial-gradient(ellipse_at_78%_28%,rgba(255,255,255,0.18),transparent_50%)]"
        />

        <div className="relative z-10 mx-auto max-w-[1200px] px-6 pt-6 lg:pt-10">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-6">
              <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-[52px] lg:leading-[1.08]">
                Audit-Grade{' '}
                <span className="font-serif italic font-normal">Fair-Value</span>{' '}
                Accounting for Solana
              </h1>
              <p className="max-w-md text-base leading-relaxed text-white/90">
                Turn raw Solana DAO balances into FASB ASU 2023-08 / ASC 820 schedules, LARV
                liquidity haircuts, and verifiable on-chain Memo attestations.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/app"
                  className="inline-flex items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#0f68cc] dark:text-[#2a8ffa] shadow-sm transition-colors hover:bg-slate-50"
                >
                  Open Leaderboard
                </Link>
                <Link
                  href="/app/workstation"
                  className="inline-flex items-center justify-center rounded-full bg-[#146fd6] px-6 py-3 text-sm font-semibold text-white ring-1 ring-white/35 transition-colors hover:bg-[#0f5bb5]"
                >
                  Inspect Workstation
                </Link>
              </div>
            </div>

            {/* Right Elevated SaaS Dashboard Preview (Sidebar + Main Panel matching ref) */}
            <div className="lg:col-span-7 lg:-mr-12">
              <div className="overflow-hidden rounded-3xl border border-white/50 bg-white/95 text-slate-900 shadow-[0_28px_70px_-18px_rgba(5,60,140,0.32)] backdrop-blur-md dark:border-[#333333]/80 dark:bg-[#1f1f1f]/95 dark:text-slate-100">
                <div className="grid grid-cols-12">
                  {/* Mini Sidebar matching in-app SaaS shell */}
                  <div className="hidden border-r border-slate-200/80 bg-[#f9f9f9] p-4 dark:border-[#333333] dark:bg-[#1f1f1f] sm:col-span-4 sm:block">
                    <div className="flex items-center gap-2 pb-4">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#146fd6] text-[10px] font-bold text-white">
                        FB
                      </span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        Fairbook
                      </span>
                    </div>
                    <div className="space-y-1 text-xs">
                      <div className="rounded-lg bg-[#146fd6] px-2.5 py-2 font-medium text-white">
                        Home
                      </div>
                      <div className="rounded-lg px-2.5 py-2 font-medium text-slate-600 dark:text-neutral-300">
                        Workstation
                      </div>
                      <div className="rounded-lg px-2.5 py-2 font-medium text-slate-600 dark:text-neutral-300">
                        Audit Verifier
                      </div>
                      <div className="pt-3 text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                        Exports
                      </div>
                      <div className="rounded-lg px-2.5 py-1.5 text-slate-500 dark:text-neutral-300">
                        GAAP / IFRS CSV
                      </div>
                      <div className="rounded-lg px-2.5 py-1.5 text-slate-500 dark:text-neutral-300">
                        Salted JSON Proof
                      </div>
                    </div>
                  </div>

                  {/* Mini Main Dashboard */}
                  <div className="col-span-12 p-5 sm:col-span-8">
                    <div className="flex items-center justify-between border-b border-slate-200/80 pb-3 dark:border-[#333333]">
                      <div>
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          Marinade Reserve
                        </p>
                        <p className="font-mono text-[11px] text-slate-600 dark:text-neutral-400">
                          Du3Ysj1w...WXFmHN
                        </p>
                      </div>
                      <span className="rounded-full bg-[#f5f8ff] px-2.5 py-1 text-[11px] font-semibold text-[#0f68cc] dark:text-[#2a8ffa] dark:bg-[#171717]">
                        ASC 820 Ready
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2.5">
                      <div className="rounded-2xl bg-[#f5f8ff] p-3 dark:bg-[#171717]">
                        <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-300">
                          Spot NAV
                        </p>
                        <p className="mt-1 text-base font-semibold tabular-nums text-slate-900 dark:text-white">
                          $42.84M
                        </p>
                      </div>
                      <div className="rounded-2xl bg-gradient-to-br from-[#146fd6] to-[#0f5bb5] p-3 text-white">
                        <p className="text-[11px] font-medium text-white/85">Realizable LARV</p>
                        <p className="mt-1 text-base font-semibold tabular-nums">$36.91M</p>
                      </div>
                      <div className="rounded-2xl bg-[#f5f8ff] p-3 dark:bg-[#171717]">
                        <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-300">
                          Haircut
                        </p>
                        <p className="mt-1 text-base font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                          -13.8%
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 space-y-2">
                      {[
                        { sym: 'SOL', icon: '/icons/tokens/sol.svg', level: 'Level 1', spot: '$28.10M', larv: '$27.42M', cut: '-2.4%' },
                        { sym: 'mSOL', icon: '/icons/tokens/msol.svg', level: 'Level 1', spot: '$9.64M', larv: '$8.39M', cut: '-13.0%' },
                        { sym: 'MNDE', icon: '/icons/daos/marinade.svg', level: 'Level 2', spot: '$5.10M', larv: '$1.10M', cut: '-78.4%' },
                      ].map((row) => (
                        <div
                          key={row.sym}
                          className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#f9f9f9] px-3 py-2 text-xs dark:border-[#333333] dark:bg-black"
                        >
                          <div className="flex items-center gap-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={row.icon} alt={row.sym} className="h-4 w-4 rounded-full object-contain" />
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {row.sym}
                            </span>
                            <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-neutral-200 dark:ring-slate-700">
                              {row.level}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 tabular-nums">
                            <span className="text-slate-500 dark:text-neutral-300">{row.spot}</span>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {row.larv}
                            </span>
                            <span className="w-11 text-right font-medium text-rose-600 dark:text-rose-400">
                              {row.cut}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: Monochrome Ecosystem & Data-Source Strip */}
      <section className="mx-auto max-w-[1200px] px-6 py-10">
        <p className="text-center text-xs font-medium text-slate-600 dark:text-neutral-400">
          Powered by live on-chain and institutional market data
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-9 gap-y-4">
          {PARTNERS.map((p) => (
            <span
              key={p.first + p.second}
              className={`inline-flex items-baseline gap-0.5 text-sm text-slate-500 dark:text-neutral-400 ${p.style}`}
            >
              <strong className="font-bold text-slate-700 dark:text-neutral-200">{p.first}</strong>
              {p.second && <span className="font-normal text-slate-600 dark:text-neutral-400">{p.second}</span>}
            </span>
          ))}
        </div>
      </section>

      {/* SECTION 3: 4-Column Value-Prop Grid with Split Header & Top Icons */}
      <section className="mx-auto max-w-[1200px] px-6 py-16">
        <div className="grid grid-cols-1 items-end gap-6 md:grid-cols-12">
          <div className="md:col-span-7">
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              Smarter Way to Audit Solana Treasuries
            </h2>
          </div>
          <div className="md:col-span-5">
            <p className="text-sm leading-relaxed text-slate-600 dark:text-neutral-300">
              Standard portfolio trackers assume infinite liquidity and zero lockups. Fairbook
              applies GAAP fair-value hierarchy rules and real DEX depth to every wallet.
            </p>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {VALUE_PROPS.map((item) => (
            <div
              key={item.title}
              className={
                item.featured
                  ? 'flex flex-col justify-between rounded-3xl bg-gradient-to-br from-[#146fd6] to-[#0f5bb5] p-6 text-white shadow-lg shadow-[#2a8ffa]/20'
                  : 'flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-[#f5f8ff] p-6 text-slate-900 dark:border-[#333333] dark:bg-[#171717] dark:text-slate-100'
              }
            >
              <div
                className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${
                  item.featured
                    ? 'bg-white text-[#0f68cc] dark:text-[#2a8ffa]'
                    : 'bg-white text-[#0f68cc] dark:text-[#2a8ffa] ring-1 ring-slate-200/80 dark:bg-[#1f1f1f] dark:ring-slate-700'
                }`}
              >
                {item.icon}
              </div>
              <div className="mt-8">
                <h3
                  className={`text-base font-semibold tracking-tight ${
                    item.featured ? 'text-white' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {item.title}
                </h3>
                <p
                  className={`mt-2 text-sm leading-relaxed ${
                    item.featured ? 'text-white/90' : 'text-slate-600 dark:text-neutral-200'
                  }`}
                >
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 4: 2 + 3 Asymmetric Bento Feature Showcase (Preview on TOP, Text at BOTTOM) */}
      <section className="mx-auto max-w-[1200px] px-6 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Features Built for Audit Readiness
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-neutral-300">
            Every calculation runs transparently from CoinGecko Analyst pools and Helius DAS
            balances, with deterministic exports ready for CPA review.
          </p>
        </div>

        {/* Top 2 Wide Bento Cards */}
        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-[#333333] dark:bg-[#1f1f1f]">
            <div className="rounded-2xl bg-[#f5f8ff] p-5 dark:bg-[#171717]">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-white p-3.5 ring-1 ring-slate-200/70 dark:bg-[#1f1f1f] dark:ring-slate-800">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Level 1</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                    $35.81M
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-neutral-300">Active liquid pools</p>
                </div>
                <div className="rounded-xl bg-white p-3.5 ring-1 ring-slate-200/70 dark:bg-[#1f1f1f] dark:ring-slate-800">
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">Level 2</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                    $1.10M
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-neutral-300">Thin / off-hours</p>
                </div>
                <div className="rounded-xl bg-white p-3.5 ring-1 ring-slate-200/70 dark:bg-[#1f1f1f] dark:ring-slate-800">
                  <p className="text-xs font-semibold text-rose-700 dark:text-rose-400">Level 3</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                    $0.00M
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-neutral-300">Locked / illiquid</p>
                </div>
              </div>
            </div>
            <div className="mt-5">
              <h3 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
                ASC 820 Fair-Value Classification
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-neutral-300">
                Assigns Level 1, Level 2, or Level 3 per asset based on principal-market pool
                liquidity, anomalous-trade ratios, and lock status.
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-[#333333] dark:bg-[#1f1f1f]">
            <div className="space-y-3 rounded-2xl bg-[#f5f8ff] p-5 dark:bg-[#171717]">
              {[
                { label: 'Headline Spot TVL', pct: '100%', val: '$42.84M', bar: 'bg-slate-400 dark:bg-slate-500' },
                { label: 'DEX Exit Slippage', pct: '89%', val: '-$4.72M', bar: 'bg-amber-500' },
                { label: 'Locked Token DLOM', pct: '86%', val: '-$1.21M', bar: 'bg-rose-500' },
                { label: 'Realizable LARV', pct: '86%', val: '$36.91M', bar: 'bg-[#2a8ffa]' },
              ].map((step) => (
                <div key={step.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-neutral-200">{step.label}</span>
                    <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                      {step.val}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200/80 dark:bg-slate-800">
                    <div className={`h-2 rounded-full ${step.bar}`} style={{ width: step.pct }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <h3 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
                Spot-to-LARV Waterfall &amp; Instant Toggles
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-neutral-300">
                Inspect slippage and DLOM deductions per asset, and toggle lock assumptions or
                weekend NYSE closes in under 50ms client-side.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom 3 Compact Bento Cards (Preview on TOP, Text at BOTTOM) */}
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-[#333333] dark:bg-[#1f1f1f]">
            <div className="flex items-center justify-between rounded-2xl bg-[#f5f8ff] px-4 py-5 text-xs dark:bg-[#171717]">
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">FIFO &amp; Weighted Avg</p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-neutral-300">
                  FL-001 DEX Gate Active
                </p>
              </div>
              <span className="rounded-full bg-[#146fd6] px-2.5 py-1 text-[11px] font-semibold text-white">
                Enforced
              </span>
            </div>
            <div className="mt-5">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                LP Cost-Basis Reconciler
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-neutral-300">
                Reconcile lot accounting across verified Raydium, Orca, and Meteora pools without
                silent estimation.
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-[#333333] dark:bg-[#1f1f1f]">
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-[#f5f8ff] px-4 py-5 text-xs font-semibold dark:bg-[#171717]">
              <span className="rounded-full bg-white px-3 py-1.5 text-slate-700 ring-1 ring-slate-200/80 dark:bg-[#1f1f1f] dark:text-slate-200 dark:ring-slate-700">
                CSV
              </span>
              <span className="rounded-full bg-[#146fd6] px-3.5 py-1.5 text-white">
                Export Proof
              </span>
              <span className="rounded-full bg-white px-3 py-1.5 text-slate-700 ring-1 ring-slate-200/80 dark:bg-[#1f1f1f] dark:text-slate-200 dark:ring-slate-700">
                PDF
              </span>
            </div>
            <div className="mt-5">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                GAAP / IFRS Exports
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-neutral-300">
                Download structured CSV workpapers, canonical JSON Proof bundles, or print-ready PDF
                schedules in one click.
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-[#333333] dark:bg-[#1f1f1f]">
            <div className="flex items-center justify-between rounded-2xl bg-[#f5f8ff] px-4 py-5 text-xs dark:bg-[#171717]">
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">SHA-256 Merkle Root</p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-neutral-300">
                  9f4a...c81e
                </p>
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-emerald-500/30">
                VERIFIED
              </span>
            </div>
            <div className="mt-5">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                1-Byte Tamper Verifier
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-neutral-300">
                Check any Fairbook JSON Proof against its Solana Mainnet Memo signature for
                bit-for-bit integrity.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: Tabbed Integrations & Single Horizontal Icon Rail */}
      <section className="mx-auto max-w-[1200px] px-6 py-16 text-center">
        <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          Connect with the Solana data stack
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm text-slate-600 dark:text-neutral-300">
          Live pricing, pool liquidity, anomalous-trade feeds, and wallet asset indexes flow into a
          single SQLite-cached valuation pipeline.
        </p>

        <div className="mt-7 inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-slate-200/80 bg-white p-1.5 dark:border-[#333333] dark:bg-[#1f1f1f]">
          {(['All', 'Pricing', 'On-Chain', 'Accounting', 'Attestation'] as IntegrationTab[]).map(
            (tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === tab
                    ? 'bg-[#146fd6] text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-neutral-200 dark:hover:text-white'
                }`}
              >
                {tab}
              </button>
            ),
          )}
        </div>

        {/* Single Horizontal Icon Rail Flanking Centered Fairbook Hub */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4 sm:gap-5">
          {leftIntegrations.map((item) => {
            const dim = activeTab !== 'All' && item.category !== activeTab;
            return (
              <div
                key={item.name}
                className={`flex flex-col items-center gap-1.5 transition-opacity ${
                  dim ? 'opacity-35' : 'opacity-100'
                }`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-[#333333] dark:bg-[#1f1f1f]">
                  <IntegrationBadge item={item} />
                </div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-neutral-300">
                  {item.name}
                </span>
              </div>
            );
          })}

          {/* Centered Fairbook Hub Square */}
          <div className="flex flex-col items-center gap-1.5 px-2">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#146fd6] to-[#0f5bb5] shadow-lg shadow-[#2a8ffa]/30">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/fairbook-white.svg" alt="Fairbook" className="h-7 w-auto" />
            </div>
            <span className="text-[11px] font-semibold text-[#0f68cc] dark:text-[#2a8ffa]">Fairbook Core</span>
          </div>

          {rightIntegrations.map((item) => {
            const dim = activeTab !== 'All' && item.category !== activeTab;
            return (
              <div
                key={item.name}
                className={`flex flex-col items-center gap-1.5 transition-opacity ${
                  dim ? 'opacity-35' : 'opacity-100'
                }`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-[#333333] dark:bg-[#1f1f1f]">
                  <IntegrationBadge item={item} />
                </div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-neutral-300">
                  {item.name}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 6: 2-Column Access & Roadmap Tiers (Centered Header + 2 Light Cards matching ref) */}
      <section className="mx-auto max-w-[1000px] px-6 py-16">
        <div className="text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Open Access &amp; Institutional Roadmap
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-slate-600 dark:text-neutral-300">
            Every P1 valuation, export, and attestation feature is live today. Institutional
            multi-entity workflows are queued for P2.
          </p>

          <div className="mt-6 inline-flex rounded-full border border-slate-200 bg-white p-1 dark:border-[#333333] dark:bg-[#1f1f1f]">
            <button
              type="button"
              onClick={() => setRoadmapMode('p1')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                roadmapMode === 'p1'
                  ? 'bg-[#146fd6] text-white'
                  : 'text-slate-600 dark:text-neutral-200'
              }`}
            >
              P1 Live Now
            </button>
            <button
              type="button"
              onClick={() => setRoadmapMode('p2')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                roadmapMode === 'p2'
                  ? 'bg-[#146fd6] text-white'
                  : 'text-slate-600 dark:text-neutral-200'
              }`}
            >
              P2 Roadmap
            </button>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-3xl border border-slate-200/80 bg-[#f5f8ff] p-7 dark:border-[#333333] dark:bg-[#1f1f1f]">
            <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
              DAO Audit Workstation
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-neutral-300">
              Full ASC 820 classification, LARV haircuts, LP cost-basis reconciliation, and Solana
              Mainnet Memo attestation.
            </p>
            <div className="mt-6 flex items-center justify-between gap-4 border-b border-slate-200/80 pb-6 dark:border-[#333333]">
              <Link
                href="/app"
                className="inline-flex rounded-full bg-[#146fd6] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0f5bb5]"
              >
                Launch App Now
              </Link>
              <span className="text-lg font-semibold text-slate-900 dark:text-white">
                {roadmapMode === 'p1' ? 'Open Access' : 'P1 Included'}
              </span>
            </div>
            <ul className="mt-6 grid grid-cols-1 gap-2.5 text-xs text-slate-700 dark:text-neutral-200 sm:grid-cols-2">
              <li>• 12-DAO Leaderboard</li>
              <li>• Corporate Benchmarks</li>
              <li>• &lt;50ms Client Toggles</li>
              <li>• GAAP CSV &amp; PDF Export</li>
              <li>• FL-001 LP DEX Gate</li>
              <li>• 1-Byte Tamper Verifier</li>
            </ul>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-7 dark:border-[#333333] dark:bg-[#1f1f1f]">
            <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
              Institutional Governance
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-neutral-300">
              Built for protocol foundations, multi-sig sub-DAOs, and accounting firms managing
              quarter-end close across wallets.
            </p>
            <div className="mt-6 flex items-center justify-between gap-4 border-b border-slate-200/80 pb-6 dark:border-[#333333]">
              <Link
                href="/docs"
                className="inline-flex rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 transition-colors hover:border-[#2a8ffa] hover:text-[#0f68cc] dark:text-[#2a8ffa] dark:border-[#333333] dark:bg-[#171717] dark:text-white dark:hover:border-[#2a8ffa]"
              >
                Read Technical Docs
              </Link>
              <span className="text-sm font-semibold text-slate-500 dark:text-neutral-300">
                P2 Roadmap
              </span>
            </div>
            <ul className="mt-6 grid grid-cols-1 gap-2.5 text-xs text-slate-700 dark:text-neutral-200 sm:grid-cols-2">
              <li>• Multi-Wallet Rollups</li>
              <li>• Squads Multisig Labels</li>
              <li>• Expanded CLMM Decoders</li>
              <li>• Scheduled Attestations</li>
              <li>• ERP Ledger Webhooks</li>
              <li>• Level 3 Roll-Forwards</li>
            </ul>
          </div>
        </div>
      </section>

      {/* SECTION 7: 3-Column Staggered Editorial Mosaic (matching ref placement) */}
      <section className="mx-auto max-w-[1200px] px-6 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Designed for every seat at the treasury table
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-neutral-300">
            Clear workpapers for stewards, auditors, delegates, and risk committees.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Column 1: Tall Dark #0c0c0c Card + Compact Light Card */}
          <div className="flex flex-col gap-5">
            <div className="flex flex-1 flex-col justify-between rounded-3xl border border-slate-800 bg-[#0c0c0c] p-7 text-white">
              <p className="text-sm leading-relaxed text-white/90">
                &ldquo;Every position carries an ASC 820 Level 1, 2, or 3 rationale, principal-market
                pool depth snapshot, and a deterministic SHA-256 salted Merkle proof ready for
                independent audit verification.&rdquo;
              </p>
              <div className="mt-8 flex items-center justify-between border-t border-white/10 pt-4">
                <span className="text-sm font-semibold">External CPA Auditors</span>
                <span className="text-xs font-medium text-white/75">1-byte tamper check</span>
              </div>
            </div>
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 dark:border-[#333333] dark:bg-[#1f1f1f]">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-neutral-200">
                &ldquo;Verify any attested NAV snapshot directly against Solana Mainnet with zero
                wallet custody or token approvals.&rdquo;
              </p>
              <p className="mt-4 text-xs font-semibold text-slate-900 dark:text-white">
                Governance Delegates
              </p>
            </div>
          </div>

          {/* Column 2: Compact Light Card + Tall Neutral Card */}
          <div className="flex flex-col gap-5">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 dark:border-[#333333] dark:bg-[#1f1f1f]">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-neutral-200">
                &ldquo;Show delegates the exact gap between headline Spot TVL and realizable LARV
                before committing to a quarterly grant budget.&rdquo;
              </p>
              <p className="mt-4 text-xs font-semibold text-slate-900 dark:text-white">
                DAO Treasury Stewards
              </p>
            </div>
            <div className="flex flex-1 flex-col justify-between rounded-3xl border border-slate-200/80 bg-[#f5f8ff] p-7 dark:border-[#333333] dark:bg-[#171717]">
              <p className="text-sm leading-relaxed text-slate-700 dark:text-neutral-200">
                &ldquo;Benchmark 12 public Solana DAO treasuries side-by-side against CoinGecko
                Public Treasuries corporate holdings, and export GAAP/IFRS CSV schedules with FIFO
                and Weighted Average LP cost basis.&rdquo;
              </p>
              <div className="mt-8 flex items-center justify-between border-t border-slate-200/80 pt-4 dark:border-[#333333]">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  DeFi Risk Committees
                </span>
                <span className="text-xs font-semibold text-[#0f68cc] dark:text-[#2a8ffa]">12 DAOs + 24 SOL Corps</span>
              </div>
            </div>
          </div>

          {/* Column 3: Compact Light Card + Tall #2a8ffa Azure Card */}
          <div className="flex flex-col gap-5">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 dark:border-[#333333] dark:bg-[#1f1f1f]">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-neutral-200">
                &ldquo;Export GAAP/IFRS CSV workpapers, JSON proof bundles, and printable PDF
                schedules straight from the workstation.&rdquo;
              </p>
              <p className="mt-4 text-xs font-semibold text-slate-900 dark:text-white">
                Tax &amp; Cost-Basis Ops
              </p>
            </div>
            <div className="flex flex-1 flex-col justify-between rounded-3xl bg-gradient-to-br from-[#146fd6] to-[#0f5bb5] p-7 text-white shadow-lg shadow-[#2a8ffa]/20">
              <p className="text-sm leading-relaxed text-white/95">
                &ldquo;Toggle locked-token DLOM assumptions and weekend NYSE equity closes in under
                50ms client-side—without waiting on a fresh RPC or API round-trip during live
                governance reviews.&rdquo;
              </p>
              <div className="mt-8 flex items-center justify-between border-t border-white/15 pt-4">
                <span className="text-sm font-semibold">Protocol Foundations</span>
                <span className="text-xs font-medium text-white/85">&lt;50ms recompute</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 8: 2-Column FAQ Section with Centered Heading */}
      <section className="mx-auto max-w-[1100px] px-6 py-16">
        <div className="mx-auto max-w-xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Your questions answered
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-neutral-300">
            Key methodology, custody, and accounting scope answers for treasury teams.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="flex h-full flex-col justify-between rounded-3xl bg-gradient-to-br from-[#146fd6] to-[#0f5bb5] p-7 text-center text-white shadow-lg shadow-[#2a8ffa]/20">
              <div className="flex flex-col items-center">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/20 text-xl font-bold text-white">
                  ?
                </span>
                <h3 className="mt-5 text-xl font-semibold tracking-tight">
                  Do you have more questions?
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-white/90">
                  Review our full CoinGecko Analyst endpoint map, ASC 820 methodology, and Solana
                  Memo schema in the docs.
                </p>
              </div>
              <div className="mt-7">
                <Link
                  href="/docs"
                  className="inline-flex w-full items-center justify-center rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#0f68cc] dark:text-[#2a8ffa] transition-colors hover:bg-slate-50"
                >
                  Read Documentation
                </Link>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-3">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="rounded-2xl border border-slate-200/80 bg-[#f5f8ff]/60 dark:border-[#333333] dark:bg-[#1f1f1f]"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-slate-900 dark:text-white"
                  >
                    <span>{faq.q}</span>
                    <span className="shrink-0 text-lg font-medium text-[#0f68cc] dark:text-[#2a8ffa]">
                      {isOpen ? '−' : '+'}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm leading-relaxed text-slate-600 dark:text-neutral-300">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 9: Edge-to-Edge Full-Bleed Cobalt CTA Banner Flush Above Footer */}
      <section className="mt-8 w-full bg-gradient-to-r from-[#146fd6] via-[#146fd6] to-[#0f5bb5] px-6 py-20 text-center text-white">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Turn headline Spot TVL into{' '}
            <span className="font-serif italic font-normal">audit-ready</span> NAV
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-white/90 sm:text-base">
            Inspect the live 12-DAO Spot-vs.-LARV Leaderboard, test any Solana treasury wallet, or
            verify an attested Merkle proof in seconds.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/app"
              className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#0f68cc] dark:text-[#2a8ffa] shadow-sm transition-colors hover:bg-slate-50"
            >
              Open Fairbook App
            </Link>
            <Link
              href="/app/verifier"
              className="rounded-full border border-white/35 bg-white/10 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/20"
            >
              Try 1-Byte Tamper Verifier
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
