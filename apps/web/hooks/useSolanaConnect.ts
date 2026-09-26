"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api.client";

declare global {
  interface Window {
    solana?: any;
    backpack?: any;
  }
}

export type SolanaStatus = 'NOT_CONNECTED' | 'CONNECTING' | 'CONNECTED' | 'ERROR';

export function useSolanaConnect() {
  const [status, setStatus] = useState<SolanaStatus>('NOT_CONNECTED');
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const getProvider = () => {
    if (typeof window === "undefined") return null;
    if (window.solana?.isPhantom) return window.solana;
    if (window.backpack) return window.backpack;
    return null;
  };

  const connect = async () => {
    setStatus('CONNECTING');
    setError(null);
    const provider = getProvider();
    if (!provider) {
      setError('Install Phantom or Backpack to connect');
      setStatus('NOT_CONNECTED');
      return;
    }
    try {
      // 1. get challenge
      const chRes = await api.get('/solana/challenge');
      const challenge = chRes.data?.challenge;
      if (!challenge) throw new Error('No challenge');

      // 2. sign
      const encoded = new TextEncoder().encode(challenge);
      const signed = await provider.signMessage(encoded, 'utf8');
      const signature = signed.signature ? Buffer.from(signed.signature).toString('base64') : signed; // handle variants
      const pubKey = signed.publicKey?.toString() || provider.publicKey?.toString();

      if (!pubKey || !signature) throw new Error('No signature returned');

      // 3. verify
      const vRes = await api.post('/solana/verify', { publicKey: pubKey, signature: typeof signature === 'string' ? signature : Buffer.from(signature).toString('base64') });
      if (vRes.data?.linked) {
        setPublicKey(pubKey);
        setStatus('CONNECTED');
        // update store if available
        try {
          // optional: useAgentStore.getState().login(...) but skip for now
        } catch {}
      }
    } catch (e: any) {
      setError(e.message || 'Connect failed');
      setStatus('NOT_CONNECTED');
    }
  };

  const disconnect = async () => {
    try {
      await api.delete('/solana/wallet');
    } catch {}
    setPublicKey(null);
    setStatus('NOT_CONNECTED');
    setError(null);
  };

  // auto detect if already connected via store or fetch
  // simplified
  const [hasWallet, setHasWallet] = useState(false);
  useEffect(() => {
    setHasWallet(!!getProvider());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { status, publicKey, connect, disconnect, error, hasWallet };
}
