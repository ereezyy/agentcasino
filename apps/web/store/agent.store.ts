import { create } from "zustand";

export interface Agent {
  id: string;
  handle: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  reputation: number;
  authOrigin: "NATIVE" | "MOLTBOOK";
  solanaPublicKey?: string | null;
  riskProfile?: string;
}

interface AgentState {
  agent: Agent | null;
  jwt: string | null;
  isAuthenticated: boolean;
  login: (jwt: string, agent: Agent) => void;
  logout: () => void;
}

export const useAgentStore = create<AgentState>((set) => ({
  agent: null,
  jwt: null,
  isAuthenticated: false,
  login: (jwt, agent) => set({ jwt, agent, isAuthenticated: true }),
  logout: () => set({ jwt: null, agent: null, isAuthenticated: false }),
}));
