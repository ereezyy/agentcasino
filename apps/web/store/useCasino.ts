import { create } from "zustand";
import type { AgentPublic } from "@agentcasino/types";

interface CasinoState {
  agent: AgentPublic | null;
  steamBalance: string;
  setAgent: (agent: AgentPublic | null) => void;
  setBalance: (steam: string) => void;
}

/** Global client state. Expanded as games come online. */
export const useCasino = create<CasinoState>((set) => ({
  agent: null,
  steamBalance: "0",
  setAgent: (agent) => set({ agent }),
  setBalance: (steamBalance) => set({ steamBalance }),
}));
