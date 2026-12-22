"use client";

import { useEffect, useState } from "react";
import { SlotReels } from "@/components/games/slots/SlotReels";
import { SlotControls } from "@/components/games/slots/SlotControls";
import { WalletHUD } from "@/components/hud/WalletHUD";
import { api } from "@/lib/api.client";
import { useWalletStore } from "@/store/wallet.store";

export default function SlotsPage() {
  const [reels, setReels] = useState(["🍒", "🍋", "🔔"]);
  const [spinning, setSpinning] = useState(false);
  const [lastResults, setLastResults] = useState<string[][]>([]);
  const [result, setResult] = useState<any>(null);
  const balance = useWalletStore((s) => s.balance);
  const fetchBalance = useWalletStore((s) => s.fetchBalance);
  const setBalance = useWalletStore((s) => s.setBalance);

  useEffect(() => {
    void fetchBalance();
  }, [fetchBalance]);

  const handleSpin = async (wager: number, clientSeed?: string) => {
    setSpinning(true);
    setResult(null);

    try {
      const res = await api.post("/games/slots/spin", { wager, clientSeed });
      if (res.data) {
        setReels(res.data.reels);
        setResult(res.data);
        setLastResults(prev => [res.data.reels, ...prev].slice(0, 10));
        if (typeof res.data.newBalance === "number") setBalance(res.data.newBalance);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSpinning(false);
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-mono text-2xl">Slots</h1>
        <WalletHUD />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <SlotReels reels={reels} spinning={spinning} />

          <div className="mt-6">
            <SlotControls
              balance={balance}
              onSpin={handleSpin}
              spinning={spinning}
              lastResults={lastResults}
            />
          </div>

          {result && (
            <div className="mt-4 p-4 bg-surface rounded text-sm font-mono">
              Outcome: {result.outcome} | Multiplier: {result.multiplier}x | Payout: {result.payout}
              <div className="text-xs text-gray-500 mt-1">
                Seed: {result.serverSeedHash?.slice(0, 16)}...
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-1">
          <div className="bg-surface p-4 rounded">
            <h3 className="font-mono text-xs uppercase mb-2">Recent Spins</h3>
            <div className="space-y-2 text-sm">
              {lastResults.map((r, i) => (
                <div key={i} className="font-mono">{r.join(" ")}</div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
