#!/usr/bin/env node
/**
 * Live CoinGecko Analyst + optional Helius DAS smoke test.
 * Reads server keys from .env.local (or process.env) without printing secrets.
 * Usage: npm run smoke:live
 */
import fs from 'node:fs';
import path from 'node:path';

const PRO_BASE = 'https://pro-api.coingecko.com/api/v3';
const SOL_MINT = 'So11111111111111111111111111111111111111112';
const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const TSLAX_MINT = 'XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB';
const SPYX_MINT = 'XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W';
const MARINADE_TREASURY = 'Du3Ysj1wKbxPKkuPPnvzQLQh8oMSVifs3jGZjJWXFmHN';

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const cgKey = process.env.COINGECKO_API_KEY?.trim() || '';
const heliusKey = process.env.HELIUS_API_KEY?.trim() || '';

console.log('=== Fairbook Live CoinGecko Analyst Smoke Test ===');
console.log(`COINGECKO_API_KEY: ${cgKey ? `present (len=${cgKey.length})` : 'MISSING'}`);
console.log(`HELIUS_API_KEY:    ${heliusKey ? `present (len=${heliusKey.length})` : 'not set (optional)'}`);
console.log('');

if (!cgKey) {
  console.error('ERROR: COINGECKO_API_KEY is not set in .env.local or environment.');
  process.exit(1);
}

let passed = 0;
let failed = 0;

async function cgGet(endpoint) {
  const start = Date.now();
  const res = await fetch(`${PRO_BASE}${endpoint}`, {
    headers: {
      Accept: 'application/json',
      'x-cg-pro-api-key': cgKey,
    },
  });
  const ms = Date.now() - start;
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { ok: res.ok, status: res.status, ms, json, rawSnippet: text.slice(0, 220) };
}

function recordResult(name, ok, detail) {
  if (ok) {
    passed += 1;
    console.log(`[PASS] ${name} — ${detail}`);
  } else {
    failed += 1;
    console.error(`[FAIL] ${name} — ${detail}`);
  }
}

async function run() {
  // 1. Batch Solana tokens multi
  const multiMints = [SOL_MINT, USDC_MINT, TSLAX_MINT, SPYX_MINT].join(',');
  const r1 = await cgGet(`/onchain/networks/solana/tokens/multi/${encodeURIComponent(multiMints)}`);
  if (r1.ok && Array.isArray(r1.json?.data)) {
    const summary = r1.json.data
      .map((item) => {
        const a = item.attributes || {};
        return `${a.symbol || a.address?.slice(0, 6)}=$${Number(a.price_usd || 0).toFixed(2)}`;
      })
      .join(', ');
    recordResult(
      '1. /onchain/networks/solana/tokens/multi',
      r1.json.data.length > 0,
      `HTTP ${r1.status} (${r1.ms}ms) | ${r1.json.data.length} tokens: ${summary}`,
    );
  } else {
    recordResult(
      '1. /onchain/networks/solana/tokens/multi',
      false,
      `HTTP ${r1.status} (${r1.ms}ms) | ${r1.rawSnippet}`,
    );
  }

  // 2. Coins markets
  const r2 = await cgGet('/coins/markets?vs_currency=usd&ids=solana,usd-coin&per_page=10&page=1');
  if (r2.ok && Array.isArray(r2.json) && r2.json.length > 0) {
    const summary = r2.json.map((c) => `${c.id}=$${c.current_price}`).join(', ');
    recordResult('2. /coins/markets', true, `HTTP ${r2.status} (${r2.ms}ms) | ${summary}`);
  } else {
    recordResult('2. /coins/markets', false, `HTTP ${r2.status} (${r2.ms}ms) | ${r2.rawSnippet}`);
  }

  // 3. Token pools (SOL)
  let topPoolAddress = null;
  const r3 = await cgGet(`/onchain/networks/solana/tokens/${SOL_MINT}/pools`);
  if (r3.ok && Array.isArray(r3.json?.data) && r3.json.data.length > 0) {
    const sorted = [...r3.json.data].sort(
      (a, b) => Number(b.attributes?.reserve_in_usd || 0) - Number(a.attributes?.reserve_in_usd || 0),
    );
    const top = sorted[0];
    topPoolAddress = top.attributes?.address || top.id?.replace(/^solana_/, '') || null;
    const dex = top.relationships?.dex?.data?.id || 'unknown';
    const reserve = Number(top.attributes?.reserve_in_usd || 0);
    recordResult(
      '3. /onchain/networks/solana/tokens/{sol}/pools',
      Boolean(topPoolAddress),
      `HTTP ${r3.status} (${r3.ms}ms) | ${r3.json.data.length} pools | top=${topPoolAddress?.slice(0, 8)}... (${dex}, $${Math.round(reserve).toLocaleString('en-US')})`,
    );
  } else {
    recordResult(
      '3. /onchain/networks/solana/tokens/{sol}/pools',
      false,
      `HTTP ${r3.status} (${r3.ms}ms) | ${r3.rawSnippet}`,
    );
  }

  // 4. Pool trades with include_anomalous=true
  if (topPoolAddress) {
    const r4 = await cgGet(
      `/onchain/networks/solana/pools/${encodeURIComponent(topPoolAddress)}/trades?include_anomalous=true`,
    );
    if (r4.ok && Array.isArray(r4.json?.data)) {
      const trades = r4.json.data;
      const sampleAttrs = trades[0]?.attributes ? Object.keys(trades[0].attributes) : [];
      const anomCount = trades.filter(
        (t) => t.attributes?.is_anomalous || t.attributes?.anomalous,
      ).length;
      recordResult(
        '4. /onchain/networks/solana/pools/{pool}/trades?include_anomalous=true',
        true,
        `HTTP ${r4.status} (${r4.ms}ms) | ${trades.length} trades, anomalous=${anomCount} | attrKeys=[${sampleAttrs.slice(0, 8).join(',')}]`,
      );
    } else {
      recordResult(
        '4. /onchain/networks/solana/pools/{pool}/trades?include_anomalous=true',
        false,
        `HTTP ${r4.status} (${r4.ms}ms) | ${r4.rawSnippet}`,
      );
    }
  } else {
    recordResult(
      '4. /onchain/networks/solana/pools/{pool}/trades?include_anomalous=true',
      false,
      'Skipped because step 3 returned no pool address',
    );
  }

  // 5. Historical market_chart/range (7 days ago)
  const nowSec = Math.floor(Date.now() / 1000);
  const targetSec = nowSec - 7 * 24 * 3600;
  const r5 = await cgGet(
    `/coins/solana/market_chart/range?vs_currency=usd&from=${targetSec - 3600}&to=${targetSec + 3600}`,
  );
  if (r5.ok && Array.isArray(r5.json?.prices) && r5.json.prices.length > 0) {
    const samplePrice = r5.json.prices[0][1];
    recordResult(
      '5. /coins/solana/market_chart/range',
      true,
      `HTTP ${r5.status} (${r5.ms}ms) | ${r5.json.prices.length} points | sample=$${Number(samplePrice).toFixed(2)}`,
    );
  } else {
    recordResult(
      '5. /coins/solana/market_chart/range',
      false,
      `HTTP ${r5.status} (${r5.ms}ms) | ${r5.rawSnippet}`,
    );
  }

  // 6. Corporate Public Treasuries (solana + bitcoin)
  for (const coin of ['solana', 'bitcoin']) {
    const r6 = await cgGet(`/companies/public_treasury/${coin}`);
    if (r6.ok && Array.isArray(r6.json?.companies)) {
      const topCorp = r6.json.companies[0];
      recordResult(
        `6. /companies/public_treasury/${coin}`,
        r6.json.companies.length > 0,
        `HTTP ${r6.status} (${r6.ms}ms) | ${r6.json.companies.length} companies | top=${topCorp?.name || 'n/a'} (${topCorp?.symbol || ''})`,
      );
    } else {
      recordResult(
        `6. /companies/public_treasury/${coin}`,
        false,
        `HTTP ${r6.status} (${r6.ms}ms) | ${r6.rawSnippet}`,
      );
    }
  }

  // 7. Optional Helius DAS live check
  if (heliusKey) {
    const start = Date.now();
    const res = await fetch(`https://mainnet.helius-rpc.com/?api-key=${encodeURIComponent(heliusKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 'fairbook-live-smoke',
        method: 'getAssetsByOwner',
        params: {
          ownerAddress: MARINADE_TREASURY,
          page: 1,
          limit: 50,
          displayOptions: { showFungible: true, showNativeBalance: true },
        },
      }),
    });
    const ms = Date.now() - start;
    const data = await res.json().catch(() => null);
    if (res.ok && data?.result) {
      const solBal = ((data.result.nativeBalance?.lamports || 0) / 1e9).toFixed(2);
      const itemCount = Array.isArray(data.result.items) ? data.result.items.length : 0;
      recordResult(
        '7. Helius DAS getAssetsByOwner (Marinade Reserve)',
        true,
        `HTTP ${res.status} (${ms}ms) | SOL=${solBal} | fungibleItems=${itemCount}`,
      );
    } else {
      recordResult(
        '7. Helius DAS getAssetsByOwner (Marinade Reserve)',
        false,
        `HTTP ${res.status} (${ms}ms) | ${JSON.stringify(data?.error || data).slice(0, 200)}`,
      );
    }
  }

  console.log('');
  console.log(`Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Smoke test crashed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
