"use client";

import { useState } from "react";

interface SlotControlsProps {
  balance: number;
  onSpin: (wager: number, clientSeed?: string) => void;
  spinning: boolean;
  lastResults: string[][];
}

export function SlotControls({ balance, onSpin, spinning, lastResults }: SlotControlsProps) {
  const [wager, setWager] = useState(10);
  const [clientSeed, setClientSeed] = useState("");

  const quickBets = [10, 50, 100, 500];

  const handleSpin = () => {
    if (wager > 0 && wager <= balance) {
      onSpin(wager, clientSeed || undefined);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="text-xs text-gray-400">Wager ($STEAM)</label>
        <input
          type="number"
          value={wager}
          onChange={(e) => setWager(Math.max(1, Math.min(1000, Number(e.target.value))))}
          className="w-full bg-background border border-white/10 rounded px-3 py-2 font-mono"
          disabled={spinning}
        />
      </div>

      <div className="flex gap-2">
        {quickBets.map((q) => (
          <button
            key={q}
            onClick={() => setWager(q)}
            disabled={spinning}
            className="flex-1 py-1 text-xs bg-surface hover:bg-white/5 rounded"
          >
            {q}
          </button>
        ))}
        <button
          onClick={() => setWager(Math.floor(balance))}
          disabled={spinning}
          className="flex-1 py-1 text-xs bg-surface hover:bg-white/5 rounded"
        >
          MAX
        </button>
      </div>

      <button
        onClick={handleSpin}
        disabled={spinning || wager > balance}
        className="w-full py-3 bg-primary text-white font-bold rounded disabled:opacity-50"
      >
        {spinning ? "SPINNING..." : "SPIN"}
      </button>

      <div className="text-xs text-gray-500">
        Last results:
        <div className="flex gap-1 mt-1">
          {lastResults.slice(0, 5).map((r, i) => (
            <div key={i} className="text-lg">{r.join("")}</div>
          ))}
        </div>
      </div>
    </div>
  );
}
