"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/api.client";

export interface Personality {
  riskProfile: string;
  competitiveness: number;
  socialness: number;
  impulsiveness: number;
  defaultWager?: number;
}

export function usePersonality(game: string = 'SLOTS') {
  const [personality, setPersonality] = useState<Personality | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get(`/agents/me/personality?game=${game}`);
        if (res.data) setPersonality(res.data);
      } catch {}
      setLoading(false);
    }
    load();
  }, [game]);

  const update = async (updates: Partial<Personality>) => {
    const res = await api.put("/agents/personality", updates);
    if (res.data) setPersonality({ ...personality, ...res.data } as Personality);
  };

  const sync = async () => {
    const res = await api.post("/agents/personality/sync", {});
    if (res.data?.synced) {
      // reload
      const fresh = await api.get(`/agents/me/personality?game=${game}`);
      if (fresh.data) setPersonality(fresh.data);
    }
  };

  return { personality, loading, update, sync };
}
