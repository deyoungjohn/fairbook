import { NextResponse } from 'next/server';
import { CoinGeckoApiError, MissingProviderKeyError } from '@/lib/coingecko';
import { HeliusApiError, validateSolanaAddress } from '@/lib/helius';
import { buildTreasuryReport } from '@/lib/treasury';

export async function GET(
  request: Request,
  context: { params: Promise<{ address: string }> },
): Promise<NextResponse> {
  const { address } = await context.params;

  try {
    validateSolanaAddress(address);
  } catch {
    return NextResponse.json(
      { error: 'Invalid Solana public key address.' },
      { status: 400 },
    );
  }

  const { searchParams } = new URL(request.url);
  const atParam = searchParams.get('at');
  let valuationTimestamp: string | undefined;

  if (atParam !== null && atParam.trim() !== '') {
    const parsedMs = Date.parse(atParam);
    if (Number.isNaN(parsedMs)) {
      return NextResponse.json(
        { error: 'Invalid valuation timestamp (?at=).' },
        { status: 400 },
      );
    }
    valuationTimestamp = new Date(parsedMs).toISOString();
  }

  const lockedParam = searchParams.get('locked');
  const lockedMints = lockedParam
    ? lockedParam
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean)
    : undefined;

  try {
    const report = await buildTreasuryReport(address, {
      valuationTimestamp,
      lockedMints,
    });
    return NextResponse.json(report, { status: 200 });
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
      { error: 'Failed to build treasury report.' },
      { status: 500 },
    );
  }
}
