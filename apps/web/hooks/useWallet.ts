"use client";

import { useCallback, useEffect } from "react";
import { api, getToken } from "@/lib/api.client";
import { useWalletStore } from "@/store/wallet.store";

/** Loads the wallet balance into the store and exposes a refetch. */
export function useWallet() {
  const { balance, prevBalance, loaded, setBalance } = useWalletStore();

  const refetch = useCallback(async () => {
    if (!getToken()) return;
    const res = await api.getWallet();
    if (res.data) setBalance(res.data.balance);
  }, [setBalance]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { balance, prevBalance, loaded, refetch };
}
