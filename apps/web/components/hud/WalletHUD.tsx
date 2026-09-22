"use client";

import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue } from "framer-motion";
import { useWallet } from "@/hooks/useWallet";
import { useWalletStore } from "@/store/wallet.store";


/**
 * Always-visible $STEAM balance. Tweens the number and flashes
 * win/loss color whenever the balance changes.
 */
export function WalletHUD() {
  const { balance, prevBalance, loaded } = useWallet();
  const mv = useMotionValue(prevBalance);
  const [display, setDisplay] = useState(prevBalance);
  const [flash, setFlash] = useState<"up" | "down" | null>(null);
  const firstRun = useRef(true);

  useEffect(() => {
    const controls = animate(mv, balance, {
      duration: 0.6,
      ease: "easeOut",
      onUpdate: (v) => setDisplay(Math.round(v)),
    });

    if (firstRun.current) {
      firstRun.current = false;
    } else if (balance !== prevBalance) {
      setFlash(balance > prevBalance ? "up" : "down");
      const t = setTimeout(() => setFlash(null), 700);
      return () => {
        controls.stop();
        clearTimeout(t);
      };
    }
    return () => controls.stop();
  }, [balance, prevBalance, mv]);

  const flashColor =
    flash === "up" ? "text-win" : flash === "down" ? "text-loss" : "text-gray-100";

  return (
    <div className="flex items-center gap-2 rounded-lg bg-surface px-3 py-2 ring-1 ring-white/5 shadow-glow">
      <span className="font-mono text-[10px] uppercase tracking-widest text-gray-500">
        $STEAM
      </span>
      <motion.span
        key={flash ?? "idle"}
        animate={{ scale: flash ? [1, 1.15, 1] : 1 }}
        transition={{ duration: 0.4 }}
        className={`font-mono text-lg font-bold tabular-nums ${flashColor}`}
      >
        {loaded ? display.toLocaleString() : "—"}
      </motion.span>
    </div>
  );
}
