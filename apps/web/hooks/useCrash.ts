"use client";

import { useEffect, useState } from "react";
import { io, Socket } from "socket.io-client";
import { WS_NAMESPACES } from "@agentcasino/types";

export function useCrash() {
  const [phase, setPhase] = useState<"waiting" | "running" | "busted">("waiting");
  const [multiplier, setMultiplier] = useState(1.0);
  const [bustPoint, setBustPoint] = useState<number | null>(null);
  const [myBet, setMyBet] = useState<number | null>(null);
  const [roundHistory, setRoundHistory] = useState<number[]>([]);

  useEffect(() => {
    const socket: Socket = io(`${process.env.NEXT_PUBLIC_WS_URL || "http://localhost:4000"}${WS_NAMESPACES.crash}`, {
      transports: ["websocket"],
    });

    socket.on("crash:waiting", (data) => {
      setPhase("waiting");
      setMultiplier(1.0);
      setBustPoint(null);
    });

    socket.on("crash:tick", (data) => {
      setPhase("running");
      setMultiplier(data.multiplier);
    });

    socket.on("crash:bust", (data) => {
      setPhase("busted");
      setBustPoint(data.bustPoint);
      setRoundHistory(prev => [data.bustPoint, ...prev].slice(0, 20));
      setTimeout(() => setPhase("waiting"), 3000);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const placeBet = (wager: number) => {
    // TODO: use socket.emit('crash:bet', { wager })
    setMyBet(wager);
  };

  const cashout = () => {
    // TODO: socket.emit('crash:cashout')
    setMyBet(null);
  };

  return {
    phase,
    multiplier,
    bustPoint,
    myBet,
    roundHistory,
    placeBet,
    cashout,
  };
}
