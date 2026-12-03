import type { LpCostBasisSummary, TreasuryApiResponse, ValuedHolding } from '@/lib/types';

export const ACCOUNTING_DISCLAIMER =
  'Fairbook is an audit-preparation and valuation-analytics tool, not a CPA firm or formal audit opinion.';

function csvCell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

function csvRow(cells: Array<string | number | boolean | null | undefined>): string {
  return cells.map(csvCell).join(',');
}

function formatNum(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '';
  }
  return value.toFixed(decimals);
}

function holdingToCsvRow(h: ValuedHolding): string {
  return csvRow([
    h.mint,
    h.symbol,
    h.name,
    h.tokenProgram,
    h.isTokenizedEquity ? 'Yes' : 'No',
    h.uiAmount,
    h.priceUsd !== null ? formatNum(h.priceUsd, 6) : '',
    formatNum(h.spotUsd, 2),
    formatNum(h.usableDepthUsd, 2),
    formatNum(h.anomalousTradeRatio * 100, 2),
    `Level ${h.asc820Level}`,
    formatNum(h.haircutPct * 100, 2),
    formatNum(h.larvUsd, 2),
    h.markedLockedInUi ? 'Yes' : 'No',
    h.isDustQuarantined ? 'Yes' : 'No',
    h.classificationNote,
  ]);
}

export function generateGaapCsv(
  report: TreasuryApiResponse,
  lpSummaries: LpCostBasisSummary[] = [],
): string {
  const v = report.valuation;
  const lines: string[] = [
    csvRow(['Fairbook GAAP / IFRS Treasury Audit Pack']),
    csvRow(['Treasury Address', report.address]),
    csvRow(['Valuation Timestamp (UTC)', report.valuationTimestamp]),
    csvRow(['Policy Hash', report.policyHash]),
    csvRow(['Gross Spot NAV (USD)', formatNum(v.waterfall.grossSpotUsd, 2)]),
    csvRow(['Non-Quarantined Spot NAV (USD)', formatNum(v.totalSpotUsd, 2)]),
    csvRow(['Realizable LARV (USD)', formatNum(v.totalLarvUsd, 2)]),
    csvRow(['Total Haircut (%)', formatNum(v.totalHaircutPct * 100, 2)]),
    csvRow(['Realizable Ratio (%)', formatNum(v.realizableRatio * 100, 2)]),
    csvRow(['ASC 820 Level 1 (USD / %)', `${formatNum(v.level1Usd, 2)} (${formatNum(v.level1Pct, 2)}%)`]),
    csvRow(['ASC 820 Level 2 (USD / %)', `${formatNum(v.level2Usd, 2)} (${formatNum(v.level2Pct, 2)}%)`]),
    csvRow(['ASC 820 Level 3 (USD / %)', `${formatNum(v.level3Usd, 2)} (${formatNum(v.level3Pct, 2)}%)`]),
    '',
    csvRow([
      'Mint',
      'Symbol',
      'Name',
      'Token Program',
      'Tokenized Equity',
      'Quantity',
      'Price (USD)',
      'Spot NAV (USD)',
      'Usable Depth (USD)',
      'Anomalous Ratio (%)',
      'ASC 820 Level',
      'Haircut (%)',
      'Realizable LARV (USD)',
      'Locked/Vesting',
      'Quarantined Dust',
      'Classification Note',
    ]),
  ];

  for (const h of report.valuedHoldings) {
    lines.push(holdingToCsvRow(h));
  }
  for (const h of report.quarantinedDust) {
    lines.push(holdingToCsvRow(h));
  }

  if (lpSummaries.length > 0) {
    lines.push('');
    lines.push(csvRow(['LP Cost-Basis Summaries']));
    lines.push(
      csvRow([
        'Method',
        'Pricing Source',
        'Total Added (USD)',
        'Total Removed (USD)',
        'Remaining Cost Basis (USD)',
        'Realized PnL (USD)',
        'Unrealized PnL (USD)',
      ]),
    );
    for (const lp of lpSummaries) {
      lines.push(
        csvRow([
          lp.method === 'fifo' ? 'FIFO' : 'Weighted Average',
          lp.pricingSource === 'coingecko_liquidity_events'
            ? 'CG Liquidity Events'
            : 'Helius RPC + CG History',
          formatNum(lp.totalAddedUsd, 2),
          formatNum(lp.totalRemovedUsd, 2),
          formatNum(lp.remainingCostBasisUsd, 2),
          formatNum(lp.realizedPnlUsd, 2),
          lp.unrealizedPnlUsd !== null ? formatNum(lp.unrealizedPnlUsd, 2) : 'N/A',
        ]),
      );
    }
  }

  lines.push('');
  lines.push(csvRow(['Disclaimer', ACCOUNTING_DISCLAIMER]));

  return lines.join('\r\n');
}

export function generateAuditProofJson(
  report: TreasuryApiResponse,
  lpSummaries: LpCostBasisSummary[] = [],
): string {
  const payload = {
    schemaVersion: 1,
    app: 'fairbook',
    address: report.address,
    fetchedAt: report.fetchedAt,
    valuationTimestamp: report.valuationTimestamp,
    policyHash: report.policyHash,
    policy: report.valuation.policy,
    summary: report.valuation,
    valuedHoldings: report.valuedHoldings,
    quarantinedDust: report.quarantinedDust,
    lpSummaries,
    disclaimer: ACCOUNTING_DISCLAIMER,
  };
  return JSON.stringify(payload, null, 2);
}

function escapeHtml(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtUsdHtml(n: number): string {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function generatePrintableAuditHtml(
  report: TreasuryApiResponse,
  lpSummaries: LpCostBasisSummary[] = [],
): string {
  const v = report.valuation;
  const wf = v.waterfall;

  const holdingsRows = [...report.valuedHoldings, ...report.quarantinedDust]
    .map(
      (h) => `
      <tr>
        <td><strong>${escapeHtml(h.symbol)}</strong><br><small>${escapeHtml(h.name)}</small></td>
        <td><code>${escapeHtml(h.mint.slice(0, 8))}...</code></td>
        <td class="num">${escapeHtml(h.uiAmount.toLocaleString('en-US', { maximumFractionDigits: 4 }))}</td>
        <td class="num">${escapeHtml(fmtUsdHtml(h.spotUsd))}</td>
        <td class="num">${escapeHtml(fmtUsdHtml(h.usableDepthUsd))}</td>
        <td>Level ${escapeHtml(h.asc820Level)}${h.isDustQuarantined ? ' (Dust)' : ''}</td>
        <td class="num">${escapeHtml((h.haircutPct * 100).toFixed(2))}%</td>
        <td class="num"><strong>${escapeHtml(fmtUsdHtml(h.larvUsd))}</strong></td>
        <td>${escapeHtml(h.classificationNote)}</td>
      </tr>`,
    )
    .join('');

  const lpSection =
    lpSummaries.length > 0
      ? `
      <h2>LP Cost-Basis Reconciliation</h2>
      <table>
        <thead>
          <tr>
            <th>Method</th>
            <th>Pricing Source</th>
            <th class="num">Total Added</th>
            <th class="num">Total Removed</th>
            <th class="num">Remaining Basis</th>
            <th class="num">Realized PnL</th>
            <th class="num">Unrealized PnL</th>
          </tr>
        </thead>
        <tbody>
          ${lpSummaries
            .map(
              (lp) => `
            <tr>
              <td>${escapeHtml(lp.method === 'fifo' ? 'FIFO' : 'Weighted Avg')}</td>
              <td>${escapeHtml(
                lp.pricingSource === 'coingecko_liquidity_events'
                  ? 'CG Liquidity Events'
                  : 'Helius RPC + CG History',
              )}</td>
              <td class="num">${escapeHtml(fmtUsdHtml(lp.totalAddedUsd))}</td>
              <td class="num">${escapeHtml(fmtUsdHtml(lp.totalRemovedUsd))}</td>
              <td class="num">${escapeHtml(fmtUsdHtml(lp.remainingCostBasisUsd))}</td>
              <td class="num">${escapeHtml(fmtUsdHtml(lp.realizedPnlUsd))}</td>
              <td class="num">${escapeHtml(
                lp.unrealizedPnlUsd !== null ? fmtUsdHtml(lp.unrealizedPnlUsd) : 'N/A',
              )}</td>
            </tr>`,
            )
            .join('')}
        </tbody>
      </table>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Fairbook Audit Pack — ${escapeHtml(report.address)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 32px; line-height: 1.45; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    h2 { font-size: 15px; margin: 24px 0 8px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
    .meta { font-size: 12px; color: #475569; margin-bottom: 16px; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 16px 0; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 12px; }
    .kpi-label { font-size: 11px; text-transform: uppercase; color: #64748b; }
    .kpi-val { font-size: 17px; font-weight: 700; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-top: 8px; }
    th, td { border: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #f8fafc; font-weight: 600; }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .footer { margin-top: 28px; padding-top: 12px; border-top: 1px solid #cbd5e1; font-size: 11px; color: #475569; }
    @media print { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>Fairbook — ASC 820 &amp; LARV Treasury Audit Pack</h1>
  <div class="meta">
    <div><strong>Treasury:</strong> <code>${escapeHtml(report.address)}</code></div>
    <div><strong>Valuation Timestamp (UTC):</strong> ${escapeHtml(report.valuationTimestamp)}</div>
    <div><strong>Policy Hash:</strong> <code>${escapeHtml(report.policyHash)}</code></div>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Gross Spot NAV</div><div class="kpi-val">${escapeHtml(fmtUsdHtml(wf.grossSpotUsd))}</div></div>
    <div class="kpi"><div class="kpi-label">Realizable LARV</div><div class="kpi-val">${escapeHtml(fmtUsdHtml(v.totalLarvUsd))}</div></div>
    <div class="kpi"><div class="kpi-label">Total Haircut</div><div class="kpi-val">${escapeHtml((v.totalHaircutPct * 100).toFixed(2))}%</div></div>
    <div class="kpi"><div class="kpi-label">Realizable Ratio</div><div class="kpi-val">${escapeHtml((v.realizableRatio * 100).toFixed(2))}%</div></div>
  </div>

  <h2>LARV Waterfall Bridge</h2>
  <table>
    <tbody>
      <tr><td>Gross Spot NAV</td><td class="num">${escapeHtml(fmtUsdHtml(wf.grossSpotUsd))}</td></tr>
      <tr><td>Dust / Spam Quarantine</td><td class="num">-${escapeHtml(fmtUsdHtml(wf.dustQuarantineDeductionUsd))}</td></tr>
      <tr><td>Anomalous Prints</td><td class="num">-${escapeHtml(fmtUsdHtml(wf.anomalousDeductionUsd))}</td></tr>
      <tr><td>Thin Pool Depth</td><td class="num">-${escapeHtml(fmtUsdHtml(wf.thinDepthDeductionUsd))}</td></tr>
      <tr><td>Off-Hours US Equity Downgrade</td><td class="num">-${escapeHtml(fmtUsdHtml(wf.offHoursEquityDeductionUsd))}</td></tr>
      <tr><td>Locked / Vesting (Level 3)</td><td class="num">-${escapeHtml(fmtUsdHtml(wf.lockedDeductionUsd))}</td></tr>
      <tr><td>Illiquid Long-Tail Floor</td><td class="num">-${escapeHtml(fmtUsdHtml(wf.illiquidFloorDeductionUsd))}</td></tr>
      <tr><td><strong>Final Realizable LARV</strong></td><td class="num"><strong>${escapeHtml(fmtUsdHtml(wf.finalLarvUsd))}</strong></td></tr>
    </tbody>
  </table>

  <h2>ASC 820 Holdings Classification</h2>
  <table>
    <thead>
      <tr>
        <th>Asset</th>
        <th>Mint</th>
        <th class="num">Quantity</th>
        <th class="num">Spot NAV</th>
        <th class="num">Pool Depth</th>
        <th>ASC 820</th>
        <th class="num">Haircut</th>
        <th class="num">LARV</th>
        <th>Classification Note</th>
      </tr>
    </thead>
    <tbody>${holdingsRows}</tbody>
  </table>

  ${lpSection}

  <div class="footer">${escapeHtml(ACCOUNTING_DISCLAIMER)}</div>
</body>
</html>`;
}

export function downloadFile(content: string, filename: string, mimeType: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function openPrintableAuditReport(html: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  const win = window.open('', '_blank', 'noopener,noreferrer');
  if (!win) {
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  win.print();
}

export async function generateSaltedAuditProofJson(
  report: TreasuryApiResponse,
  lpSummaries: LpCostBasisSummary[] = [],
  nonces?: string[],
): Promise<string> {
  const { buildAuditProofPackage } = await import('@/lib/merkle');
  const pkg = await buildAuditProofPackage(report, lpSummaries, nonces);
  return JSON.stringify(pkg, null, 2);
}
