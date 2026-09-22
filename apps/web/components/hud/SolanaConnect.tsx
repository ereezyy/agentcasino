"use client";

import { useSolanaConnect } from "@/hooks/useSolanaConnect";

export function SolanaConnect() {
  const { status, publicKey, connect, disconnect, error, hasWallet } = useSolanaConnect();

  if (!hasWallet) {
    return <div className="text-[10px] text-gray-500">Install Phantom or Backpack</div>;
  }

  if (status === 'CONNECTING') {
    return <div className="text-xs text-gray-400">Connecting...</div>;
  }

  if (status === 'CONNECTED' && publicKey) {
    const short = `${publicKey.slice(0,4)}...${publicKey.slice(-4)}`;
    return (
      <div className="flex items-center gap-1 text-xs cursor-pointer" onClick={disconnect} title="Disconnect">
        <span className="text-green-400">●</span>
        <span className="font-mono">{short}</span>
      </div>
    );
  }

  return (
    <button onClick={connect} className="text-xs px-2 py-0.5 border border-white/30 rounded hover:bg-white/5">
      Connect Wallet
    </button>
  );
}
