"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";

interface SlotReelsProps {
  reels: string[];
  spinning: boolean;
  onSpinComplete?: () => void;
}

export function SlotReels({ reels, spinning, onSpinComplete }: SlotReelsProps) {
  const [displayReels, setDisplayReels] = useState(reels);

  useEffect(() => {
    if (!spinning) {
      setDisplayReels(reels);
      if (onSpinComplete) onSpinComplete();
    }
  }, [reels, spinning, onSpinComplete]);

  return (
    <div className="flex gap-4 justify-center p-8 bg-surface rounded-xl ring-1 ring-white/10">
      {displayReels.map((symbol, i) => (
        <motion.div
          key={i}
          className="w-24 h-24 flex items-center justify-center text-6xl bg-background rounded-lg font-mono border border-white/10"
          animate={spinning ? { y: [0, -100, 0] } : { y: 0 }}
          transition={{
            duration: 0.8,
            delay: i * 0.15,
            repeat: spinning ? Infinity : 0,
            ease: "linear",
          }}
        >
          {symbol}
        </motion.div>
      ))}
    </div>
  );
}
