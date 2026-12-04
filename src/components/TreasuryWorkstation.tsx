'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AttestMemoButton } from '@/components/AttestMemoButton';
import { HoldingsAsc820Table } from '@/components/HoldingsAsc820Table';
import { LarvWaterfallChart } from '@/components/LarvWaterfallChart';
import { LpCostBasisTable } from '@/components/LpCostBasisTable';
import { buildDemoTreasuryReport, DEMO_HOLDINGS } from '@/lib/demo-treasury';
import {
  downloadFile,
  generateSaltedAuditProofJson,
  generateGaapCsv,
  generatePrintableAuditHtml,
  openPrintableAuditReport,
} from '@/lib/export';
import { getUsEquityMarketStatus } from '@/lib/market-hours';
import type {
  CostBasisMethod,
  EnrichedHolding,
  LpCostBasisSummary,
  TreasuryApiResponse,
} from '@/lib/types';
import { valueTreasuryHoldings } from '@/lib/valuation';

interface TreasuryWorkstationProps {
  address: string;
  initialLabel?: string;
}

const WEEKDAY_OPEN_ISO = '2026-06-10T15:00:00.000Z'; // 11:00 ET Wednesday
const WEEKEND_CLOSE_ISO = '2026-06-13T16:00:00.000Z'; // 12:00 ET Saturday

function fmtUsd(n: number): string {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function toDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '2026-06-10T15:00';
  return d.toISOString().slice(0, 16);
}

export function TreasuryWorkstation({ address, initialLabel }: TreasuryWorkstationProps) {
  const [baseReport, setBaseReport] = useState<TreasuryApiResponse | null>(null);
  const [rawHoldings, setRawHoldings] = useState<EnrichedHolding[]>([]);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [valuationIso, setValuationIso] = useState<string>(WEEKDAY_OPEN_ISO);
  const [lockedMints, setLockedMints] = useState<Set<string>>(new Set());
  const [lpMethod, setLpMethod] = useState<CostBasisMethod>('fifo');
  const [activeLpSummary, setActiveLpSummary] = useState<LpCostBasisSummary | null>(null);
  const [activeSection, setActiveSection] = useState<'overview' | 'lp'>('overview');

  const loadDemoSnapshot = useCallback(() => {
    const demo = buildDemoTreasuryReport(address, valuationIso, Array.from(lockedMints));
    setBaseReport(demo);
    setRawHoldings(DEMO_HOLDINGS);
    setIsDemoMode(true);
    setErrorMsg(null);
    setLoading(false);
  }, [address, valuationIso, lockedMints]);

  useEffect(() => {
    let cancelled = false;
    async function fetchTreasury() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(`/api/treasury/${encodeURIComponent(address)}`);
        if (res.status === 503) {
          if (!cancelled) {
            const demo = buildDemoTreasuryReport(address, WEEKDAY_OPEN_ISO, []);
            setBaseReport(demo);
            setRawHoldings(DEMO_HOLDINGS);
            setIsDemoMode(true);
            setLoading(false);
          }
          return;
        }
        const data = await res.json();
        if (!res.ok) {
          if (!cancelled) {
            setErrorMsg(data.error ?? `Failed to load treasury (${res.status}).`);
            setLoading(false);
          }
          return;
        }
        if (!cancelled) {
          const typed = data as TreasuryApiResponse;
          setBaseReport(typed);
          setRawHoldings(typed.holdings);
          setValuationIso(typed.valuationTimestamp || new Date().toISOString());
          setIsDemoMode(false);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          const demo = buildDemoTreasuryReport(address, WEEKDAY_OPEN_ISO, []);
          setBaseReport(demo);
          setRawHoldings(DEMO_HOLDINGS);
          setIsDemoMode(true);
          setLoading(false);
        }
      }
    }
    fetchTreasury();
    return () => {
      cancelled = true;
    };
  }, [address]);

  const liveReport = useMemo<TreasuryApiResponse | null>(() => {
    if (!baseReport) return null;
    const valuationDate = new Date(valuationIso);
    const validDate = Number.isNaN(valuationDate.getTime()) ? new Date() : valuationDate;
    const { valuedHoldings, quarantinedDust, valuation } = valueTreasuryHoldings(rawHoldings, {
      valuationDate: validDate,
      lockedMints: Array.from(lockedMints),
    });

    return {
      ...baseReport,
      valuationTimestamp: validDate.toISOString(),
      valuedHoldings,
      quarantinedDust,
      valuation,
      policyHash: valuation.policyHash,
    };
  }, [baseReport, rawHoldings, valuationIso, lockedMints]);

  const marketStatus = useMemo(() => {
    const d = new Date(valuationIso);
    return getUsEquityMarketStatus(Number.isNaN(d.getTime()) ? new Date() : d);
  }, [valuationIso]);

  const isWeekendTestActive = valuationIso === WEEKEND_CLOSE_ISO;

  function handleToggleLocked(mint: string) {
    setLockedMints((prev) => {
      const next = new Set(prev);
      if (next.has(mint)) next.delete(mint);
      else next.add(mint);
      return next;
    });
  }

  function handleToggleWeekendClose() {
    setValuationIso((prev) => (prev === WEEKEND_CLOSE_ISO ? WEEKDAY_OPEN_ISO : WEEKEND_CLOSE_ISO));
  }

  const handleLpSummaryChange = useCallback((summary: LpCostBasisSummary) => {
    setActiveLpSummary(summary);
  }, []);

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white shadow-sm dark:bg-[#111827] p-10 text-center text-sm text-slate-600 dark:text-slate-300">
        Loading Solana treasury holdings &amp; liquidity depth...
      </div>
    );
  }

  if (errorMsg || !liveReport) {
    return (
      <div className="space-y-4 rounded-xl border border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-6">
        <p className="text-sm text-rose-800 dark:text-rose-200">{errorMsg ?? 'Unable to render treasury report.'}</p>
        <button
          type="button"
          onClick={loadDemoSnapshot}
          className="rounded-lg bg-[#057bfc] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2467fd]"
        >
          Load Demo Snapshot
        </button>
      </div>
    );
  }

  const v = liveReport.valuation;
  const lpList = activeLpSummary ? [activeLpSummary] : [];

  return (
    <div className="space-y-6">
      {isDemoMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          <div>
            <strong>Demo Snapshot Mode:</strong> Displaying deterministic offline treasury fixture
            for interactive ASC 820 &amp; LARV modeling (server API keys not configured or offline).
          </div>
          <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono text-[11px]">
            OFFLINE FIXTURE
          </span>
        </div>
      )}

      {/* Top Header & Action Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white shadow-sm dark:bg-[#111827] p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
              {initialLabel ?? 'Treasury Audit Workstation'}
            </h1>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${
                marketStatus.isClosed
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 ring-amber-500/30'
                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-emerald-500/30'
              }`}
            >
              {marketStatus.reason === 'open'
                ? `NYSE Open (${marketStatus.timeEt} ET)`
                : marketStatus.reason === 'weekend'
                  ? `NYSE Closed: Weekend (${marketStatus.isoDateEt})`
                  : marketStatus.reason === 'nyse_holiday'
                    ? `NYSE Closed: Holiday (${marketStatus.isoDateEt})`
                    : `NYSE Closed: After-Hours (${marketStatus.timeEt} ET)`}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <code className="rounded bg-[#f5f8ff] dark:bg-[#161f31] px-2 py-0.5 font-mono text-slate-700 dark:text-slate-200">
              {liveReport.address}
            </code>
            <span>
              Policy Hash:{' '}
              <code className="font-mono text-emerald-700 dark:text-emerald-300">{liveReport.policyHash}</code>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isDemoMode && (
            <button
              type="button"
              onClick={loadDemoSnapshot}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-[#f5f8ff] dark:bg-[#161f31] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-slate-500"
            >
              Load Demo Snapshot
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              downloadFile(
                generateGaapCsv(liveReport, lpList),
                `fairbook-audit-${liveReport.address.slice(0, 8)}.csv`,
                'text/csv;charset=utf-8',
              )
            }
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-[#f5f8ff] dark:bg-[#161f31] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-slate-500"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => openPrintableAuditReport(generatePrintableAuditHtml(liveReport, lpList))}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-[#f5f8ff] dark:bg-[#161f31] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-slate-500"
          >
            Print / PDF
          </button>
          <button
            type="button"
            onClick={async () => {
              const json = await generateSaltedAuditProofJson(liveReport, lpList);
              downloadFile(json, 'fairbook-audit-proof.json', 'application/json');
            }}
            className="rounded-lg border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-[#2467fd]/20"
          >
            Export JSON Proof
          </button>
          <AttestMemoButton report={liveReport} lpSummaries={lpList} />
        </div>
      </div>

      {/* Interactive Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white shadow-sm dark:bg-[#111827] px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Valuation Timestamp (UTC):
            <input
              type="datetime-local"
              value={toDatetimeLocalValue(valuationIso)}
              onChange={(e) => {
                if (e.target.value) {
                  setValuationIso(new Date(`${e.target.value}:00Z`).toISOString());
                }
              }}
              className="ml-2 rounded-md border border-slate-200 dark:border-slate-700 bg-[#f5f8ff] dark:bg-[#161f31] px-2.5 py-1 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <button
            type="button"
            onClick={handleToggleWeekendClose}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ring-1 transition ${
              isWeekendTestActive
                ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200 ring-amber-500/40'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 ring-slate-700 hover:bg-slate-700'
            }`}
          >
            {isWeekendTestActive ? 'Reset to Weekday NYSE Open' : 'Test Weekend Close'}
          </button>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200/80 dark:border-slate-800 bg-[#f5f8ff] dark:bg-[#0b0f17] p-1 text-xs">
          <button
            type="button"
            onClick={() => setActiveSection('overview')}
            className={`rounded-md px-3 py-1.5 font-medium transition ${
              activeSection === 'overview'
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:text-slate-200'
            }`}
          >
            ASC 820 &amp; LARV Waterfall
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('lp')}
            className={`rounded-md px-3 py-1.5 font-medium transition ${
              activeSection === 'lp'
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:text-slate-200'
            }`}
          >
            LP Cost-Basis Reconciler
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white shadow-sm dark:bg-[#111827] p-4">
          <div className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">Gross Spot NAV</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {fmtUsd(v.waterfall.grossSpotUsd)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Non-dust: {fmtUsd(v.totalSpotUsd)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white shadow-sm dark:bg-[#111827] p-4">
          <div className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">Realizable LARV</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {fmtUsd(v.totalLarvUsd)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Off-hours downgrades: {v.offHoursDowngradeCount}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white shadow-sm dark:bg-[#111827] p-4">
          <div className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Haircut</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-rose-400">
            {(v.totalHaircutPct * 100).toFixed(2)}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            -{fmtUsd(v.totalHaircutUsd)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white shadow-sm dark:bg-[#111827] p-4">
          <div className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">Realizable Ratio</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#057bfc] dark:text-[#60a5fa]">
            {(v.realizableRatio * 100).toFixed(2)}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Anomalous flags: {v.anomalousCount}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white shadow-sm dark:bg-[#111827] p-4">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span>ASC 820 L1 / L2 / L3</span>
          </div>
          <div className="mt-2.5 flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              style={{ width: `${v.level1Pct}%` }}
              className="bg-emerald-500"
              title={`Level 1: ${v.level1Pct.toFixed(1)}%`}
            />
            <div
              style={{ width: `${v.level2Pct}%` }}
              className="bg-amber-500"
              title={`Level 2: ${v.level2Pct.toFixed(1)}%`}
            />
            <div
              style={{ width: `${v.level3Pct}%` }}
              className="bg-rose-500"
              title={`Level 3: ${v.level3Pct.toFixed(1)}%`}
            />
          </div>
          <div className="mt-2 flex justify-between font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
            <span className="text-emerald-700 dark:text-emerald-300">L1 {v.level1Pct.toFixed(0)}%</span>
            <span className="text-amber-700 dark:text-amber-300">L2 {v.level2Pct.toFixed(0)}%</span>
            <span className="text-rose-700 dark:text-rose-300">L3 {v.level3Pct.toFixed(0)}%</span>
          </div>
        </div>
      </div>

      {/* Main Content */}
      {activeSection === 'overview' ? (
        <div className="space-y-6">
          <LarvWaterfallChart waterfall={v.waterfall} />
          <HoldingsAsc820Table
            valuedHoldings={liveReport.valuedHoldings}
            quarantinedDust={liveReport.quarantinedDust}
            lockedMints={lockedMints}
            onToggleLocked={handleToggleLocked}
          />
        </div>
      ) : (
        <LpCostBasisTable
          walletAddress={liveReport.address}
          method={lpMethod}
          onMethodChange={setLpMethod}
          onSummaryChange={handleLpSummaryChange}
        />
      )}
    </div>
  );
}
