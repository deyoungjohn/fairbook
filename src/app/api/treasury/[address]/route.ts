import { NextResponse } from 'next/server';
import { CoinGeckoApiError, MissingProviderKeyError } from '@/lib/coingecko';
import { HeliusApiError, validateSolanaAddress } from '@/lib/helius';
import { buildTreasuryReport } from '@/lib/treasury';

export async function GET(
  _request: Request,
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

  try {
    const report = await buildTreasuryReport(address);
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
