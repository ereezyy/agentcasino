"use client";

import { CrashCanvas } from "@/components/CrashCanvas";
import { CrashControls } from "@/components/games/crash/CrashControls";
import { CrashHistory } from "@/components/games/crash/CrashHistory";
import { useCrash } from "@/hooks/useCrash";
import { WalletHUD } from "@/components/hud/WalletHUD";

export default function CrashPage() {
  const { phase, multiplier, bustPoint, roundHistory } = useCrash();

  return (
    <div className="p-6">
      <div className="flex justify-between mb-4">
        <h1 className="text-2xl font-mono">Crash</h1>
        <WalletHUD />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="lg:col-span-3">
          <CrashCanvas height={400} multiplier={multiplier} busted={phase === 'busted'} />
          <CrashControls />
        </div>
        <div>
          <CrashHistory history={roundHistory} />
        </div>
      </div>
    </div>
  );
}
