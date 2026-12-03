import { NextResponse } from 'next/server';
import { Connection } from '@solana/web3.js';
import { buildDemoAuditProofAndCert, DEMO_WALLET_ADDRESS } from '@/lib/demo-proof';
import { extractFairbookMemoFromTransaction } from '@/lib/memo';

const BASE58_SIG_RE = /^[1-9A-HJ-NP-Za-km-z]{64,88}$/;

function getServerRpcUrl(): string {
  const heliusKey = process.env.HELIUS_API_KEY?.trim();
  if (heliusKey) {
    return `https://mainnet.helius-rpc.com/?api-key=${encodeURIComponent(heliusKey)}`;
  }
  return process.env.NEXT_PUBLIC_SOLANA_RPC_URL?.trim() || 'https://api.mainnet-beta.solana.com';
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ txSig: string }> },
): Promise<NextResponse> {
  const { txSig } = await context.params;

  if (txSig === 'demo') {
    const { cert } = await buildDemoAuditProofAndCert();
    return NextResponse.json(
      {
        txSig: 'demo',
        isDemo: true,
        confirmed: true,
        signerPubkey: DEMO_WALLET_ADDRESS,
        blockTime: Math.floor(Date.parse('2026-06-10T15:00:05Z') / 1000),
        slot: 342_819_204,
        cert,
        solscanUrl: null,
      },
      { status: 200 },
    );
  }

  if (!BASE58_SIG_RE.test(txSig)) {
    return NextResponse.json(
      { error: 'Invalid Solana transaction signature format.' },
      { status: 400 },
    );
  }

  try {
    const connection = new Connection(getServerRpcUrl(), 'confirmed');
    const tx = await connection.getParsedTransaction(txSig, {
      maxSupportedTransactionVersion: 0,
      commitment: 'confirmed',
    });

    if (!tx) {
      return NextResponse.json(
        { error: 'Transaction not found on Solana mainnet.' },
        { status: 404 },
      );
    }

    const extracted = extractFairbookMemoFromTransaction(tx);
    if (!extracted) {
      return NextResponse.json(
        { error: 'Transaction does not contain a valid Fairbook spl-memo certificate.' },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        txSig,
        isDemo: false,
        confirmed: true,
        signerPubkey: extracted.signerPubkey,
        blockTime: extracted.blockTime,
        slot: extracted.slot,
        cert: extracted.cert,
        solscanUrl: `https://solscan.io/tx/${txSig}`,
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Failed to query Solana RPC for transaction verification.' },
      { status: 502 },
    );
  }
}
