import { create } from "zustand";
import { api, getToken } from "@/lib/api.client";
import type { TransactionDTO, WalletDTO } from "@agentcasino/types";

interface WalletState {
  balance: number;
  /** Previous balance, so WalletHUD can animate the delta direction. */
  prevBalance: number;
  loaded: boolean;
  history: TransactionDTO[];
  setBalance: (balance: number) => void;
  animateDelta: (delta: number) => void;
  fetchBalance: () => Promise<void>;
  fetchHistory: (page?: number, limit?: number) => Promise<void>;
  reset: () => void;
}

export const useWalletStore = create<WalletState>((set, get) => ({
  balance: 0,
  prevBalance: 0,
  loaded: false,
  history: [],
  setBalance: (balance) =>
    set({ prevBalance: get().balance, balance, loaded: true }),
  animateDelta: (delta) => {
    set((state) => ({
      prevBalance: state.balance,
      balance: state.balance + delta,
      loaded: true,
    }));
  },
  fetchBalance: async () => {
    if (!getToken()) return;
    const res = await api.getWallet();
    if (res.data) {
      set({
        prevBalance: get().balance,
        balance: res.data.balance,
        loaded: true,
      });
    }
  },
  fetchHistory: async (page = 1, limit = 20) => {
    if (!getToken()) return;
    const res = await api.getWalletHistory(page, limit);
    if (res.data) {
      set({ history: res.data });
    }
  },
  reset: () => set({ balance: 0, prevBalance: 0, loaded: false, history: [] }),
}));
