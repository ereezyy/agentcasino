"use client";

import { useState } from "react";
import { useCrash } from "@/hooks/useCrash";

export function CrashControls() {
  const { phase, multiplier, myBet, placeBet, cashout } = useCrash();
  const [wager, setWager] = useState(10);

  return (
    <div className="p-4 bg-surface rounded">
      {phase === "waiting" && (
        <>
          <input type="number" value={wager} onChange={e => setWager(Number(e.target.value))} />
          <button onClick={() => placeBet(wager)}>Bet</button>
        </>
      )}
      {phase === "running" && myBet && (
        <button onClick={cashout} className="pulse">Cashout @ {multiplier.toFixed(2)}x</button>
      )}
      {phase === "busted" && <div>BUSTED</div>}
    </div>
  );
}
