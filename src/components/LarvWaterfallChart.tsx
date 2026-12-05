'use client';

import type { LarvWaterfallBreakdown } from '@/lib/types';

interface LarvWaterfallChartProps {
  waterfall: LarvWaterfallBreakdown;
}

interface WaterfallStep {
  key: string;
  label: string;
  shortLabel: string;
  amount: number;
  start: number;
  end: number;
  kind: 'total' | 'deduction';
  description: string;
}

function formatCompactUsd(amount: number, signed = false): string {
  const abs = Math.abs(amount);
  let formatted: string;
  if (abs >= 1_000_000) {
    formatted = `$${(abs / 1_000_000).toFixed(2)}M`;
  } else if (abs >= 1_000) {
    formatted = `$${(abs / 1_000).toFixed(1)}K`;
  } else {
    formatted = `$${abs.toFixed(0)}`;
  }
  if (!signed || amount === 0) return formatted;
  return amount < 0 ? `-${formatted}` : `+${formatted}`;
}

export function LarvWaterfallChart({ waterfall }: LarvWaterfallChartProps) {
  const gross = Math.max(waterfall.grossSpotUsd, 0);
  const scaleMax = gross > 0 ? gross : 1;

  const deductions: Array<{
    key: string;
    label: string;
    shortLabel: string;
    value: number;
    description: string;
  }> = [
    {
      key: 'dust',
      label: 'Dust / Spam Quarantine',
      shortLabel: 'Dust',
      value: waterfall.dustQuarantineDeductionUsd,
      description: 'Holdings < $100 spot and < $5,000 pool depth isolated from main NAV.',
    },
    {
      key: 'anomalous',
      label: 'Anomalous Prints',
      shortLabel: 'Anomalous',
      value: waterfall.anomalousDeductionUsd,
      description: 'Slippage & wash-trade haircut triggered by > 5% anomalous pool trades.',
    },
    {
      key: 'depth',
      label: 'Thin Pool Depth',
      shortLabel: 'Thin Depth',
      value: waterfall.thinDepthDeductionUsd,
      description: 'Market-impact haircut where position exceeds 20% of pool depth or 10% clean volume.',
    },
    {
      key: 'offhours',
      label: 'Off-Hours Equity',
      shortLabel: 'Off-Hours',
      value: waterfall.offHoursEquityDeductionUsd,
      description: 'Tokenized US equities downgraded Level 1 -> Level 2 outside NYSE 09:30–16:00 ET.',
    },
    {
      key: 'locked',
      label: 'Locked / Vesting',
      shortLabel: 'Locked L3',
      value: waterfall.lockedDeductionUsd,
      description: 'Contractually locked or vesting tokens marked as ASC 820 Level 3.',
    },
    {
      key: 'illiquid',
      label: 'Illiquid Floor',
      shortLabel: 'Illiquid L3',
      value: waterfall.illiquidFloorDeductionUsd,
      description: 'Long-tail assets (< $10,000 usable depth or unpriced) floored at 85%–100% haircut.',
    },
  ];

  const steps: WaterfallStep[] = [];
  steps.push({
    key: 'gross',
    label: 'Gross Spot NAV',
    shortLabel: 'Gross Spot',
    amount: gross,
    start: 0,
    end: gross,
    kind: 'total',
    description: 'Unadjusted mark-to-market spot value across all scanned tokens.',
  });

  let running = gross;
  for (const d of deductions) {
    const val = Math.max(d.value, 0);
    const next = Math.max(0, running - val);
    steps.push({
      key: d.key,
      label: d.label,
      shortLabel: d.shortLabel,
      amount: -val,
      start: next,
      end: running,
      kind: 'deduction',
      description: d.description,
    });
    running = next;
  }

  steps.push({
    key: 'larv',
    label: 'Final Realizable LARV',
    shortLabel: 'Final LARV',
    amount: waterfall.finalLarvUsd,
    start: 0,
    end: waterfall.finalLarvUsd,
    kind: 'total',
    description: 'Liquidity-Adjusted Realizable Value after all ASC 820 & slippage haircuts.',
  });

  const chartHeight = 190;
  const topPad = 24;
  const barWidth = 56;
  const gap = 22;
  const totalWidth = steps.length * barWidth + (steps.length - 1) * gap + 24;

  const yPos = (val: number) => topPad + chartHeight - (val / scaleMax) * chartHeight;

  return (
    <div className="rounded-xl border border-slate-200/80 dark:border-[#333333] bg-white shadow-sm dark:bg-[#0d0d11] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Spot-vs.-LARV Waterfall Bridge</h2>
          <p className="text-xs text-slate-500 dark:text-neutral-300">
            Decomposes headline Spot NAV into Liquidity-Adjusted Realizable Value across ASC 820 tiers.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
            Spot / Realizable LARV
          </span>
          <span className="inline-flex items-center gap-1.5 text-rose-400">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
            Haircut Deduction
          </span>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <svg
          viewBox={`0 0 ${totalWidth} ${chartHeight + topPad + 44}`}
          className="h-64 w-full min-w-[620px]"
          role="img"
          aria-label="Spot-vs.-LARV Waterfall Chart"
        >
          {/* Baseline gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((pct) => {
            const y = topPad + chartHeight * (1 - pct);
            return (
              <line
                key={pct}
                x1={0}
                x2={totalWidth}
                y1={y}
                y2={y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
            );
          })}

          {steps.map((step, idx) => {
            const x = 12 + idx * (barWidth + gap);
            const yTop = yPos(step.end);
            const yBottom = yPos(step.start);
            const rawHeight = Math.max(yBottom - yTop, step.amount === 0 ? 2 : 4);
            const pctOfGross = gross > 0 ? (Math.abs(step.amount) / gross) * 100 : 0;

            const fill =
              step.key === 'gross'
                ? '#2a8ffa'
                : step.key === 'larv'
                  ? '#10b981'
                  : step.amount === 0
                    ? '#94a3b8'
                    : step.key === 'offhours' || step.key === 'locked'
                      ? '#f59e0b'
                      : '#f43f5e';

            const valueLabel =
              step.kind === 'total'
                ? formatCompactUsd(step.amount)
                : step.amount === 0
                  ? '$0'
                  : formatCompactUsd(step.amount, true);

            return (
              <g key={step.key}>
                <title>
                  {`${step.label}: ${valueLabel} (${pctOfGross.toFixed(1)}% of Gross Spot)\n${step.description}`}
                </title>

                {/* Connector line from previous step */}
                {idx > 0 && idx < steps.length - 1 && (
                  <line
                    x1={x - gap}
                    x2={x}
                    y1={yPos(step.end)}
                    y2={yPos(step.end)}
                    className="stroke-slate-300 dark:stroke-slate-600"
                    strokeDasharray="2 2"
                    strokeWidth={1}
                  />
                )}

                <rect
                  x={x}
                  y={yTop}
                  width={barWidth}
                  height={rawHeight}
                  rx={4}
                  fill={fill}
                  fillOpacity={step.amount === 0 ? 0.45 : 0.9}
                />

                <text
                  x={x + barWidth / 2}
                  y={Math.max(12, yTop - 6)}
                  textAnchor="middle"
                  className="fill-slate-800 dark:fill-slate-200 text-[10px] font-semibold"
                >
                  {valueLabel}
                </text>

                <text
                  x={x + barWidth / 2}
                  y={topPad + chartHeight + 16}
                  textAnchor="middle"
                  className="fill-slate-600 dark:fill-slate-300 text-[10px] font-medium"
                >
                  {step.shortLabel}
                </text>

                <text
                  x={x + barWidth / 2}
                  y={topPad + chartHeight + 30}
                  textAnchor="middle"
                  className="fill-slate-600 dark:fill-neutral-300 text-[9px]"
                >
                  {`${pctOfGross.toFixed(1)}%`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
