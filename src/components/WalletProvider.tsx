'use client';

import { useCallback } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import type { Connection, Transaction } from '@solana/web3.js';
import { ConnectWalletButton } from '@/components/ConnectWalletButton';
import { SolanaWalletProvider } from '@/components/SolanaWalletProvider';

export { SolanaWalletProvider as WalletProvider, ConnectWalletButton as WalletHeaderButton };

export function useSolanaWallet() {
  const { wallet, publicKey, connected, connecting, sendTransaction, disconnect } = useWallet();

  const signAndSendTransaction = useCallback(
    async (tx: Transaction, connection: Connection): Promise<string> => {
      if (!publicKey) {
        throw new Error('Connect a Solana wallet first.');
      }
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
      tx.feePayer = publicKey;
      tx.recentBlockhash = blockhash;
      const signature = await sendTransaction(tx, connection);
      await connection.confirmTransaction(
        { signature, blockhash, lastValidBlockHeight },
        'confirmed',
      );
      return signature;
    },
    [publicKey, sendTransaction],
  );

  return {
    walletName: wallet?.adapter.name ?? null,
    publicKey,
    connected,
    connecting,
    disconnect,
    signAndSendTransaction,
  };
}
