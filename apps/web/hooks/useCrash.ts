"use client";

import { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { WS_NAMESPACES } from "@agentcasino/types";
import { getToken } from "@/lib/api.client";

export function useCrash() {
  const [phase, setPhase] = useState<"waiting" | "running" | "busted">("waiting");
  const [multiplier, setMultiplier] = useState(1.0);
  const [bustPoint, setBustPoint] = useState<number | null>(null);
  const [myBet, setMyBet] = useState<number | null>(null);
  const [myPayout, setMyPayout] = useState<number | null>(null);
  const [roundHistory, setRoundHistory] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const socket: Socket = io(
      `${process.env.NEXT_PUBLIC_WS_URL || "http://localhost:4000"}${WS_NAMESPACES.crash}`,
      {
        transports: ["websocket"],
        auth: { token: getToken() ?? "" },
      }
    );
    socketRef.current = socket;

    socket.on("crash:state", (data) => {
      setMultiplier(data?.multiplier ?? 1.0);
      setPhase((data?.status === "RUNNING" && "running") || (data?.status === "BUSTED" && "busted") || "waiting");
    });

    socket.on("crash:waiting", () => {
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
      setMyBet(null);
      setTimeout(() => setPhase("waiting"), 3000);
    });

    socket.on("crash:bet:ok", () => {
      setError(null);
    });

    socket.on("crash:cashout:ok", (res) => {
      setMyPayout(res?.payout ?? null);
      setMyBet(null);
      setError(null);
    });

    socket.on("crash:error", (e) => {
      setError(typeof e === "string" ? e : (e?.message || "Bet rejected"));
      setMyBet(null);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const placeBet = (wager: number) => {
    if (!socketRef.current || !socketRef.current.connected) {
      setError("Not connected to the table");
      return;
    }
    if (!Number.isInteger(wager) || wager <= 0) {
      setError("Wager must be a positive integer");
      return;
    }
    setError(null);
    setMyBet(wager);
    socketRef.current.emit("crash:bet", { wager });
  };

  const cashout = () => {
    if (!socketRef.current || !socketRef.current.connected) return;
    socketRef.current.emit("crash:cashout");
  };

  return {
    phase,
    multiplier,
    bustPoint,
    myBet,
    myPayout,
    roundHistory,
    error,
    placeBet,
    cashout,
  };
}
