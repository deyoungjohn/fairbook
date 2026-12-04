'use client';

import Link from 'next/link';
import { useState } from 'react';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';

const PARTNERS = [
  'CoinGecko Analyst',
  'Helius DAS',
  'Solana Mainnet',
  'Marinade DAO',
  'Jupiter',
  'Jito Network',
];

const VALUE_PROPS = [
  {
    title: 'FASB ASU 2023-08 Ready',
    description:
      'Classifies every Solana token into ASC 820 Level 1, 2, or 3 using live pool liquidity and anomalous-trade screening.',
    featured: false,
  },
  {
    title: 'Realizable LARV Haircuts',
    description:
      'Separates headline Spot TVL from Liquidity-Adjusted Realizable Value by modeling DEX exit slippage and unlock locks.',
    featured: true,
  },
  {
    title: 'Strict LP Cost Basis',
    description:
      'Reconciles FIFO and Weighted Average LP basis on supported pools while gating unsupported DEXs with explicit coverage flags.',
    featured: false,
  },
  {
    title: 'On-Chain Memo Proof',
    description:
      'Publishes a salted Merkle root via read-only spl-memo with zero fund custody so any auditor can verify 1-byte integrity.',
    featured: false,
  },
];

type IntegrationTab = 'All' | 'Pricing' | 'On-Chain' | 'Accounting' | 'Attestation';

const INTEGRATION_ITEMS: { name: string; category: Exclude<IntegrationTab, 'All'>; tag: string }[] = [
  { name: 'CoinGecko Analyst', category: 'Pricing', tag: 'CG' },
  { name: 'GeckoTerminal DEX', category: 'Pricing', tag: 'GT' },
  { name: 'Helius DAS RPC', category: 'On-Chain', tag: 'HL' },
  { name: 'Solana Mainnet', category: 'On-Chain', tag: 'SOL' },
  { name: 'GAAP / IFRS CSV', category: 'Accounting', tag: 'CSV' },
  { name: 'Salted Merkle Proof', category: 'Attestation', tag: 'SHA' },
  { name: 'SPL Memo v2', category: 'Attestation', tag: 'MEMO' },
];

const ROLE_PERSPECTIVES = [
  {
    role: 'DAO Treasury Stewards',
    quote:
      'Show delegates the exact gap between headline Spot TVL and realizable LARV before committing to a quarterly grant budget.',
    metric: '-18.4% avg haircut surfaced',
    variant: 'light' as const,
  },
  {
    role: 'External CPA Auditors',
    quote:
      'Every position carries an ASC 820 Level 1/2/3 rationale, pool depth snapshot, and a deterministic SHA-256 Merkle proof.',
    metric: '1-byte tamper detection',
    variant: 'dark' as const,
  },
  {
    role: 'Protocol Foundations',
    quote:
      'Toggle locked-token DLOM and weekend equity closes in under 50ms without waiting on a fresh API round-trip.',
    metric: '<50ms client recompute',
    variant: 'azure' as const,
  },
  {
    role: 'DeFi Risk Committees',
    quote:
      'Benchmark Solana DAO treasuries side-by-side against CoinGecko Public Treasuries corporate benchmarks.',
    metric: '12 DAOs + 24 Sol corps',
    variant: 'light' as const,
  },
  {
    role: 'Tax & Cost-Basis Ops',
    quote:
      'Export GAAP/IFRS CSV workpapers, JSON proof bundles, and printable PDF schedules straight from the workstation.',
    metric: 'FIFO + Weighted Avg',
    variant: 'light' as const,
  },
  {
    role: 'Governance Delegates',
    quote:
      'Verify any attested NAV snapshot directly against Solana Mainnet with zero wallet custody or token approvals.',
    metric: 'Read-only spl-memo',
    variant: 'light' as const,
  },
];

const FAQS = [
  {
    q: 'Does Fairbook ever custody funds or request token transfer approvals?',
    a: 'No. Fairbook is strictly read-only for valuation and uses the Solana Memo program (spl-memo) exclusively for optional NAV root attestation. It never requests token transfers or program spending authority.',
  },
  {
    q: 'How is LARV different from standard Spot TVL?',
    a: 'Spot TVL multiplies token balance by headline spot price regardless of pool depth or lockups. LARV deducts simulated DEX exit slippage (depth-scaled) and Discounts for Lack of Marketability (DLOM) for locked or vesting allocations.',
  },
  {
    q: 'What happens when a wallet holds LP tokens from an unsupported DEX?',
    a: 'Under the FL-001 DEX coverage gate, Fairbook only computes automated FIFO/Weighted Average basis on verified Raydium, Orca, and Meteora pools within supported date bounds. Unsupported LP positions are flagged explicitly rather than silently estimated.',
  },
  {
    q: 'How does Fairbook handle tokenized equities like TSLAx or SPYx on weekends?',
    a: 'Tokenized equities follow NYSE market hours. When evaluated on weekends or US market holidays, Fairbook flags the off-hours state and lets auditors toggle between last NYSE close and 24/7 DEX spot price.',
  },
  {
    q: 'Is Fairbook a CPA firm or formal audit opinion?',
    a: 'No. Fairbook is an audit-preparation and valuation-analytics workstation designed to produce structured ASC 820 workpapers and verifiable cryptographic proofs for finance teams and independent auditors.',
  },
];

export function LandingPage() {
  const [activeTab, setActiveTab] = useState<IntegrationTab>('All');
  const [roadmapMode, setRoadmapMode] = useState<'p1' | 'p2'>('p1');
  const [openFaq, setOpenFaq] = useState<number>(0);

  const visibleIntegrations =
    activeTab === 'All'
      ? INTEGRATION_ITEMS
      : INTEGRATION_ITEMS.filter((item) => item.category === activeTab);

  return (
    <div className="min-h-screen bg-[#f9f9f9] text-slate-900 dark:bg-[#0b0f17] dark:text-slate-100">
      {/* SECTION 1: Full-Bleed Azure-Sky Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#057bfc] via-[#2a8ffa] to-[#f9f9f9] pb-20 dark:from-[#06244f] dark:via-[#0b3975] dark:to-[#0b0f17]">
        {/* Subtle atmospheric cloud-like highlights matching reference */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(ellipse_at_22%_18%,rgba(255,255,255,0.22),transparent_55%),radial-gradient(ellipse_at_78%_30%,rgba(255,255,255,0.16),transparent_50%)]"
        />

        <SiteHeader mode="landing" />

        <div className="relative z-10 mx-auto max-w-[1200px] px-6 pt-12 pb-8 lg:pt-16">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-6">
              <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
                Audit-Grade{' '}
                <span className="font-serif italic font-normal">Fair-Value</span>{' '}
                Accounting for Solana Treasuries
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
                Turn raw Solana DAO balances into FASB ASU 2023-08 / ASC 820 schedules,
                Liquidity-Adjusted Realizable Value (LARV) haircuts, and verifiable on-chain Memo
                attestations.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/app"
                  className="inline-flex items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#057bfc] shadow-sm transition-colors hover:bg-slate-50"
                >
                  Open DAO Leaderboard
                </Link>
                <Link
                  href="/app/workstation"
                  className="inline-flex items-center justify-center rounded-full border border-white/35 bg-white/15 px-6 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25"
                >
                  Inspect Workstation
                </Link>
              </div>
            </div>

            {/* Right Elevated Dashboard Preview Card */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl border border-white/40 bg-white/95 p-5 text-slate-900 shadow-[0_24px_60px_-15px_rgba(5,60,140,0.28)] backdrop-blur-md dark:border-slate-700/80 dark:bg-[#111827]/95 dark:text-slate-100">
                <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5 dark:border-slate-800">
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Treasury Snapshot · Marinade Reserve
                    </p>
                    <p className="font-mono text-xs text-slate-400 dark:text-slate-500">
                      Du3Ysj...FmHN
                    </p>
                  </div>
                  <span className="rounded-full bg-[#f5f8ff] px-3 py-1 text-xs font-semibold text-[#057bfc] dark:bg-[#161f31] dark:text-[#60a5fa]">
                    ASC 820 Ready
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3">
                  <div className="rounded-2xl bg-[#f5f8ff] p-3.5 dark:bg-[#161f31]">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Headline Spot
                    </p>
                    <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                      $42.84M
                    </p>
                  </div>
                  <div className="rounded-2xl bg-gradient-to-br from-[#057bfc] to-[#2467fd] p-3.5 text-white">
                    <p className="text-[11px] font-medium text-white/80">Realizable LARV</p>
                    <p className="mt-1 text-lg font-semibold tabular-nums">$36.91M</p>
                  </div>
                  <div className="rounded-2xl bg-[#f5f8ff] p-3.5 dark:bg-[#161f31]">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Total Haircut
                    </p>
                    <p className="mt-1 text-lg font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                      -13.8%
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5">
                  {[
                    { sym: 'SOL', level: 'Level 1', spot: '$28.10M', larv: '$27.42M', cut: '-2.4%' },
                    { sym: 'mSOL', level: 'Level 1', spot: '$9.64M', larv: '$8.39M', cut: '-13.0%' },
                    { sym: 'MNDE', level: 'Level 2', spot: '$5.10M', larv: '$1.10M', cut: '-78.4%' },
                  ].map((row) => (
                    <div
                      key={row.sym}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900/60"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-semibold text-slate-900 dark:text-white">{row.sym}</span>
                        <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
                          {row.level}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 tabular-nums">
                        <span className="text-slate-500 dark:text-slate-400">{row.spot}</span>
                        <span className="font-semibold text-slate-900 dark:text-white">{row.larv}</span>
                        <span className="w-12 text-right font-medium text-rose-600 dark:text-rose-400">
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
      </section>

      {/* SECTION 2: Monochrome Ecosystem & Data-Source Strip */}
      <section className="mx-auto max-w-[1200px] px-6 py-10">
        <p className="text-center text-xs font-medium uppercase tracking-widest text-slate-400 dark:text-slate-500">
          Powered by live on-chain and institutional market data
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
          {PARTNERS.map((name) => (
            <span
              key={name}
              className="text-sm font-semibold tracking-tight text-slate-400 dark:text-slate-500"
            >
              {name}
            </span>
          ))}
        </div>
      </section>

      {/* SECTION 3: 4-Column Value-Prop Grid with Split Header & Featured Cobalt Card */}
      <section className="mx-auto max-w-[1200px] px-6 py-16">
        <div className="grid grid-cols-1 items-end gap-6 md:grid-cols-12">
          <div className="md:col-span-7">
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              Built for the gap between{' '}
              <span className="font-serif italic font-normal text-[#057bfc] dark:text-[#60a5fa]">
                spot price
              </span>{' '}
              and audit reality
            </h2>
          </div>
          <div className="md:col-span-5">
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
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
                  ? 'flex flex-col justify-between rounded-3xl bg-gradient-to-br from-[#057bfc] to-[#2467fd] p-6 text-white shadow-lg shadow-[#057bfc]/20'
                  : 'flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-[#f5f8ff] p-6 text-slate-900 dark:border-slate-800 dark:bg-[#161f31] dark:text-slate-100'
              }
            >
              <div>
                <h3
                  className={`text-lg font-semibold tracking-tight ${
                    item.featured ? 'text-white' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {item.title}
                </h3>
                <p
                  className={`mt-3 text-sm leading-relaxed ${
                    item.featured ? 'text-white/90' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {item.description}
                </p>
              </div>
              <div className="mt-6">
                <Link
                  href="/docs"
                  className={`inline-flex items-center text-xs font-semibold ${
                    item.featured
                      ? 'text-white underline-offset-4 hover:underline'
                      : 'text-[#057bfc] hover:underline dark:text-[#60a5fa]'
                  }`}
                >
                  Read specification →
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 4: 2 + 3 Asymmetric Bento Feature Showcase */}
      <section id="features" className="mx-auto max-w-[1200px] px-6 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            One workstation from raw{' '}
            <span className="font-serif italic font-normal text-[#057bfc] dark:text-[#60a5fa]">
              on-chain balances
            </span>{' '}
            to verified workpapers
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Every calculation runs transparently from CoinGecko Analyst pools and Helius DAS
            balances, with deterministic exports ready for audit review.
          </p>
        </div>

        {/* Top 2 Wide Cards */}
        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
            <h3 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
              ASC 820 Fair-Value Classification
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Automatically assigns Level 1, Level 2, or Level 3 per asset based on principal-market
              pool liquidity, anomalous-trade ratios, and lock status.
            </p>
            <div className="mt-6 grid grid-cols-3 gap-3 rounded-2xl bg-[#f5f8ff] p-4 dark:bg-[#161f31]">
              <div>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Level 1</p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                  $35.81M
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Active liquid pools</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">Level 2</p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                  $1.10M
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Thin / locked inputs</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-rose-700 dark:text-rose-400">Level 3</p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                  $0.00M
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Unobservable</p>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
            <h3 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Spot-to-LARV Waterfall &amp; Instant Toggles
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Inspect exact slippage and DLOM deductions per asset, and toggle lock assumptions or
              weekend NYSE equity closes in under 50ms client-side.
            </p>
            <div className="mt-6 space-y-3 rounded-2xl bg-[#f5f8ff] p-4 dark:bg-[#161f31]">
              {[
                { label: 'Headline Spot TVL', pct: '100%', val: '$42.84M', bar: 'bg-slate-400 dark:bg-slate-500' },
                { label: 'DEX Exit Slippage', pct: '89%', val: '-$4.72M', bar: 'bg-amber-500' },
                { label: 'Locked Token DLOM', pct: '86%', val: '-$1.21M', bar: 'bg-rose-500' },
                { label: 'Realizable LARV', pct: '86%', val: '$36.91M', bar: 'bg-[#057bfc]' },
              ].map((step) => (
                <div key={step.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">{step.label}</span>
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
          </div>
        </div>

        {/* Bottom 3 Compact Cards */}
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              LP Cost-Basis Reconciler
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Switch between FIFO and Weighted Average lot accounting across verified Raydium, Orca,
              and Meteora LP events.
            </p>
            <div className="mt-5 flex items-center justify-between rounded-xl bg-[#f5f8ff] px-3.5 py-2.5 text-xs dark:bg-[#161f31]">
              <span className="font-medium text-slate-600 dark:text-slate-300">FL-001 DEX Gate</span>
              <span className="font-semibold text-[#057bfc] dark:text-[#60a5fa]">Enforced</span>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              GAAP / IFRS Exports
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Download structured CSV schedules, canonical JSON Proof bundles, or print-ready PDF
              workpapers in one click.
            </p>
            <div className="mt-5 flex gap-2 text-xs font-semibold">
              <span className="rounded-lg bg-[#f5f8ff] px-2.5 py-1 text-[#057bfc] dark:bg-[#161f31] dark:text-[#60a5fa]">
                CSV
              </span>
              <span className="rounded-lg bg-[#f5f8ff] px-2.5 py-1 text-[#057bfc] dark:bg-[#161f31] dark:text-[#60a5fa]">
                JSON Proof
              </span>
              <span className="rounded-lg bg-[#f5f8ff] px-2.5 py-1 text-[#057bfc] dark:bg-[#161f31] dark:text-[#60a5fa]">
                PDF
              </span>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              1-Byte Tamper Verifier
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Upload any Fairbook JSON Proof against its Solana Mainnet Memo signature to confirm
              bit-for-bit Merkle root integrity.
            </p>
            <div className="mt-5 flex items-center justify-between rounded-xl bg-[#f5f8ff] px-3.5 py-2.5 font-mono text-xs dark:bg-[#161f31]">
              <span className="text-slate-500 dark:text-slate-400">SHA-256 Root</span>
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">VERIFIED</span>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: Tabbed Integrations & Pipeline Rail */}
      <section className="mx-auto max-w-[1200px] px-6 py-16">
        <div className="rounded-3xl border border-slate-200/80 bg-white px-6 py-12 text-center shadow-sm dark:border-slate-800 dark:bg-[#111827]">
          <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Connected to the{' '}
            <span className="font-serif italic font-normal text-[#057bfc] dark:text-[#60a5fa]">
              Solana data stack
            </span>
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-600 dark:text-slate-400">
            Live pricing, pool liquidity, anomalous-trade feeds, and wallet asset indexes flow into
            a single SQLite-cached valuation pipeline.
          </p>

          <div className="mt-7 inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full bg-[#f5f8ff] p-1.5 dark:bg-[#161f31]">
            {(['All', 'Pricing', 'On-Chain', 'Accounting', 'Attestation'] as IntegrationTab[]).map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    activeTab === tab
                      ? 'bg-[#057bfc] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ),
            )}
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            {visibleIntegrations.map((item, idx) => {
              const isCenter = idx === Math.floor(visibleIntegrations.length / 2);
              return (
                <div
                  key={item.name}
                  className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-left transition-colors ${
                    isCenter
                      ? 'bg-gradient-to-br from-[#057bfc] to-[#2467fd] text-white shadow-md shadow-[#057bfc]/25'
                      : 'border border-slate-200/80 bg-[#f9f9f9] text-slate-800 dark:border-slate-800 dark:bg-[#0b0f17] dark:text-slate-200'
                  }`}
                >
                  <span
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-xl font-mono text-xs font-bold ${
                      isCenter
                        ? 'bg-white/20 text-white'
                        : 'bg-[#f5f8ff] text-[#057bfc] dark:bg-[#161f31] dark:text-[#60a5fa]'
                    }`}
                  >
                    {item.tag}
                  </span>
                  <div>
                    <p className="text-xs font-semibold">{item.name}</p>
                    <p
                      className={`text-[11px] ${
                        isCenter ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {item.category}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 6: 2-Column Access & Roadmap Tiers with Toggle */}
      <section className="mx-auto max-w-[1200px] px-6 py-16">
        <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Open verification today,{' '}
              <span className="font-serif italic font-normal text-[#057bfc] dark:text-[#60a5fa]">
                institutional scale
              </span>{' '}
              ahead
            </h2>
            <p className="mt-2 max-w-xl text-sm text-slate-600 dark:text-slate-400">
              Every P1 valuation, export, and attestation feature is open in the app right now.
            </p>
          </div>

          <div className="inline-flex rounded-full border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-[#111827]">
            <button
              type="button"
              onClick={() => setRoadmapMode('p1')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                roadmapMode === 'p1'
                  ? 'bg-[#057bfc] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              P1 Live Now
            </button>
            <button
              type="button"
              onClick={() => setRoadmapMode('p2')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                roadmapMode === 'p2'
                  ? 'bg-[#057bfc] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              P2 Roadmap
            </button>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-3xl bg-gradient-to-br from-[#057bfc] to-[#2467fd] p-8 text-white shadow-lg shadow-[#057bfc]/20">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
              {roadmapMode === 'p1' ? 'Open Access · Live' : 'P1 Foundation Included'}
            </p>
            <h3 className="mt-2 text-2xl font-semibold">DAO Audit Workstation</h3>
            <p className="mt-2 text-sm text-white/90">
              Full ASC 820 classification, LARV haircuts, LP cost-basis reconciliation, GAAP/IFRS
              exports, and Solana Mainnet Memo attestation.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-white/95">
              <li>• Public 12-DAO Leaderboard + CoinGecko Corporate Benchmarks</li>
              <li>• Live Helius DAS + CoinGecko Analyst valuation engine</li>
              <li>• Instant &lt;50ms lock &amp; weekend-equity close toggles</li>
              <li>• Salted Merkle Tree proof + 1-Byte Tamper Verifier</li>
            </ul>
            <div className="mt-8">
              <Link
                href="/app"
                className="inline-flex rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#057bfc] transition-colors hover:bg-slate-50"
              >
                Launch App Now
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-[#111827]">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {roadmapMode === 'p2' ? 'Active Engineering Roadmap' : 'P2 Institutional Expansion'}
            </p>
            <h3 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">
              Multi-Entity &amp; Scheduled Attestations
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Built for foundations, multi-sig sub-DAOs, and accounting firms managing quarter-end
              close across dozens of wallets.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
              <li>• Multi-wallet consolidated treasury rollups &amp; Squads multisig labels</li>
              <li>• Expanded CLMM/perps LP decoder coverage beyond Raydium/Orca/Meteora</li>
              <li>• Automated quarter-end snapshot schedules &amp; ERP ledger webhooks</li>
              <li>• Historical ASC 820 roll-forward (Level 3 reconciliation schedules)</li>
            </ul>
            <div className="mt-8">
              <Link
                href="/docs"
                className="inline-flex rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-900 transition-colors hover:border-[#057bfc] hover:text-[#057bfc] dark:border-slate-700 dark:text-slate-100 dark:hover:border-[#60a5fa] dark:hover:text-[#60a5fa]"
              >
                Explore Technical Docs
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 7: 3-Column Editorial Spotlight Mosaic (with Signature #0c0c0c & #057bfc Cards) */}
      <section className="mx-auto max-w-[1200px] px-6 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Designed for every seat at the{' '}
            <span className="font-serif italic font-normal text-[#057bfc] dark:text-[#60a5fa]">
              treasury table
            </span>
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
          {ROLE_PERSPECTIVES.map((card) => {
            const cardClasses =
              card.variant === 'dark'
                ? 'bg-[#0c0c0c] text-white border border-slate-800'
                : card.variant === 'azure'
                  ? 'bg-[#057bfc] text-white border border-[#057bfc]'
                  : 'bg-white text-slate-900 border border-slate-200/80 dark:bg-[#111827] dark:text-slate-100 dark:border-slate-800';
            const subText =
              card.variant === 'light'
                ? 'text-slate-600 dark:text-slate-300'
                : 'text-white/85';
            const metricText =
              card.variant === 'light'
                ? 'text-[#057bfc] dark:text-[#60a5fa]'
                : 'text-white';

            return (
              <div
                key={card.role}
                className={`flex flex-col justify-between rounded-3xl p-6 ${cardClasses}`}
              >
                <p className={`text-sm leading-relaxed ${subText}`}>&ldquo;{card.quote}&rdquo;</p>
                <div className="mt-6 flex items-end justify-between border-t border-current/10 pt-4">
                  <span className="text-sm font-semibold">{card.role}</span>
                  <span className={`font-mono text-xs font-semibold tabular-nums ${metricText}`}>
                    {card.metric}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 8: 2-Column FAQ Section */}
      <section className="mx-auto max-w-[1200px] px-6 py-16">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="flex h-full flex-col justify-between rounded-3xl bg-gradient-to-br from-[#057bfc] to-[#2467fd] p-8 text-white shadow-lg shadow-[#057bfc]/20">
              <div>
                <h2 className="text-3xl font-semibold tracking-tight">
                  Have more questions?
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-white/90">
                  Review our full CoinGecko Analyst endpoint map, ASC 820 methodology, and Solana
                  Memo schema in the technical documentation.
                </p>
              </div>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/docs"
                  className="inline-flex rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#057bfc] transition-colors hover:bg-slate-50"
                >
                  Read Documentation
                </Link>
                <Link
                  href="/user-guide"
                  className="inline-flex rounded-full border border-white/35 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/20"
                >
                  User Guide
                </Link>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#111827]"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-slate-900 dark:text-white"
                  >
                    <span>{faq.q}</span>
                    <span className="shrink-0 font-mono text-lg text-[#057bfc] dark:text-[#60a5fa]">
                      {isOpen ? '−' : '+'}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 9: Full-Bleed Cobalt CTA Banner + 4-Column Footer */}
      <section className="mx-auto max-w-[1200px] px-6 pb-20">
        <div className="rounded-3xl bg-gradient-to-r from-[#057bfc] via-[#1c72fd] to-[#2467fd] px-8 py-14 text-center text-white shadow-xl shadow-[#057bfc]/20">
          <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
            Turn headline Spot TVL into{' '}
            <span className="font-serif italic font-normal">audit-ready</span> NAV
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-white/90 sm:text-base">
            Inspect the live 12-DAO Spot-vs.-LARV Leaderboard, test any Solana treasury wallet, or
            verify an attested Merkle proof in seconds.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/app"
              className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#057bfc] shadow-sm transition-colors hover:bg-slate-50"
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
