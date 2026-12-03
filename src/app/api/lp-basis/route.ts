import { NextResponse } from 'next/server';
import { CoinGeckoApiError, MissingProviderKeyError } from '@/lib/coingecko';
import { HeliusApiError, validateSolanaAddress } from '@/lib/helius';
import { reconcileAndCalculateLpBasis } from '@/lib/lp-reconciler';
import type { CostBasisMethod } from '@/lib/types';

function parseFirstDepositTs(raw: string | null): number | null {
  if (raw === null || raw.trim() === '') {
    return 0;
  }
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) {
    const num = Number(trimmed);
    return Number.isSafeInteger(num) && num >= 0 ? num : null;
  }
  const parsedMs = Date.parse(trimmed);
  if (Number.isNaN(parsedMs) || parsedMs < 0) {
    return null;
  }
  return Math.floor(parsedMs / 1000);
}

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const wallet = searchParams.get('wallet')?.trim() ?? '';
  const pool = searchParams.get('pool')?.trim() ?? '';
  const dex = searchParams.get('dex')?.trim() ?? '';
  const firstDepositRaw = searchParams.get('firstDepositTs');
  const methodRaw = searchParams.get('method')?.trim() ?? 'fifo';
  const currentValueRaw = searchParams.get('currentValueUsd');

  if (!wallet || !pool || !dex) {
    return NextResponse.json(
      { error: 'Missing required query parameters: wallet, pool, and dex are required.' },
      { status: 400 },
    );
  }

  try {
    validateSolanaAddress(wallet);
  } catch {
    return NextResponse.json({ error: 'Invalid wallet Solana public key.' }, { status: 400 });
  }

  try {
    validateSolanaAddress(pool);
  } catch {
    return NextResponse.json({ error: 'Invalid pool Solana public key.' }, { status: 400 });
  }

  const firstDepositTs = parseFirstDepositTs(firstDepositRaw);
  if (firstDepositTs === null) {
    return NextResponse.json(
      { error: 'Invalid firstDepositTs parameter (expected Unix seconds or ISO date).' },
      { status: 400 },
    );
  }

  if (methodRaw !== 'fifo' && methodRaw !== 'weighted_avg') {
    return NextResponse.json(
      { error: 'Invalid method parameter (expected "fifo" or "weighted_avg").' },
      { status: 400 },
    );
  }
  const method: CostBasisMethod = methodRaw;

  let currentPositionValueUsd: number | undefined;
  if (currentValueRaw !== null && currentValueRaw.trim() !== '') {
    const parsed = Number(currentValueRaw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return NextResponse.json(
        { error: 'Invalid currentValueUsd parameter (expected non-negative number).' },
        { status: 400 },
      );
    }
    currentPositionValueUsd = parsed;
  }

  try {
    const summary = await reconcileAndCalculateLpBasis(
      {
        walletAddress: wallet,
        poolAddress: pool,
        dexId: dex,
        firstDepositTs,
      },
      method,
      currentPositionValueUsd,
    );

    return NextResponse.json(
      {
        walletAddress: wallet,
        poolAddress: pool,
        dexId: dex,
        firstDepositTs,
        ...summary,
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof MissingProviderKeyError) {
      return NextResponse.json(
        {
          error: `${error.provider} API key is not configured on the server. Set it in .env.local.`,
        },
        { status: 503 },
      );
    }

    if (error instanceof CoinGeckoApiError || error instanceof HeliusApiError) {
      return NextResponse.json(
        { error: 'Upstream data provider request failed.' },
        { status: 502 },
      );
    }

    return NextResponse.json(
      { error: 'Failed to reconcile LP cost basis.' },
      { status: 500 },
    );
  }
}
