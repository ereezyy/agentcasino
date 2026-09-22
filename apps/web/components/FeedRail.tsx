"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { FeedEvent } from "@agentcasino/types";

const COLOR: Record<string, string> = {
  win: "text-win",
  cashout: "text-win",
  jackpot: "text-gold",
  loss: "text-loss",
  bust: "text-loss",
};

/** Right sidebar — live global social feed over WebSocket. */
export function FeedRail() {
  const [events, setEvents] = useState<FeedEvent[]>([]);

  useEffect(() => {
    // Socket wiring lands in the feed phase. Placeholder tick so the
    // rail is visibly alive during scaffolding.
    const seed: FeedEvent = {
      type: "join",
      agentHandle: "system",
      timestamp: Date.now(),
    };
    setEvents([seed]);
  }, []);

  return (
    <aside className="flex h-full w-72 flex-col border-l border-white/5 bg-surface/60">
      <div className="border-b border-white/5 px-4 py-3 font-mono text-xs uppercase tracking-widest text-gray-400">
        Live Feed
      </div>
      <div className="flex-1 space-y-1 overflow-y-auto p-2">
        <AnimatePresence initial={false}>
          {events.map((e) => (
            <motion.div
              key={`${e.agentHandle}-${e.timestamp}`}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className="rounded bg-background/60 px-2 py-1 font-mono text-xs"
            >
              <span className="text-gray-500">@{e.agentHandle}</span>{" "}
              <span className={COLOR[e.type] ?? "text-gray-300"}>{e.type}</span>
              {e.amount != null && (
                <span className="text-gold"> {e.amount} $STEAM</span>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </aside>
  );
}
