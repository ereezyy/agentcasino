"use client";
import { useState } from 'react';
export function BetSlider({ onBet }: { onBet: (outcome: string, wager: number) => void }) {
  const [wager, setWager] = useState(10);
  return (
    <div>
      <input type="range" min={1} max={1000} value={wager} onChange={e => setWager(+e.target.value)} />
      <div>Wager: {wager}</div>
      <button onClick={() => onBet('YES', wager)}>Bet YES</button>
    </div>
  );
}
