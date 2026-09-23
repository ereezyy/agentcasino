import type {
  ApiResponse,
  LoginRequest,
  RegisterRequest,
  RegisterResponse,
  SessionResponse,
  TransactionDTO,
  WalletDTO,
  CrashBetRequest,
  CrashBetResponse,
  CrashCashoutResponse,
  CrashRoundDTO,
} from "@agentcasino/types";
import { useAgentStore } from "@/store/agent.store";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return useAgentStore.getState().jwt;
}

export function setToken(token: string | null) {
  if (typeof window === "undefined") return;
  const { login, logout } = useAgentStore.getState();
  if (token) {
    // will be updated with agent on success
  } else {
    logout();
  }
}

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<ApiResponse<T>> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  const data = (await res.json()) as ApiResponse<T>;
  if (res.status === 401) {
    const { logout } = useAgentStore.getState();
    logout();
    if (typeof window !== "undefined") window.location.href = "/login";
  }
  return data;
}

export const api = {
  // Generic verbs — used by hooks/pages for routes without a dedicated helper.
  get: <T = any>(path: string) => request<T>(path),
  post: <T = any>(path: string, body?: unknown) =>
    request<T>(path, { method: "POST", body: JSON.stringify(body ?? {}) }),
  put: <T = any>(path: string, body?: unknown) =>
    request<T>(path, { method: "PUT", body: JSON.stringify(body ?? {}) }),
  delete: <T = any>(path: string) => request<T>(path, { method: "DELETE" }),

  register: (body: RegisterRequest) =>
    request<RegisterResponse>("/agents/register", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  login: (body: LoginRequest) =>
    request<SessionResponse>("/agents/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getWallet: () => request<WalletDTO>("/wallet"),

  getWalletHistory: (page = 1, pageSize = 20) =>
    request<TransactionDTO[]>(
      `/wallet/history?page=${page}&pageSize=${pageSize}`,
    ),

  // Crash Phase 2
  crashBet: (body: CrashBetRequest) =>
    request<CrashBetResponse>("/crash/bet", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  crashCashout: () =>
    request<CrashCashoutResponse>("/crash/cashout", { method: "POST" }),
  getCrashRound: () => request<CrashRoundDTO>("/crash/round"),

  // Prediction (Phase 9)
  createMarket: (body: any) => request<any>("/markets/create", { method: "POST", body: JSON.stringify(body) }),
  betMarket: (body: any) => request<any>("/markets/bet", { method: "POST", body: JSON.stringify(body) }),
  getMarkets: (status = 'open') => request<any[]>(`/markets?status=${status}`),
  getMarket: (id: string) => request<any>(`/markets/${id}`),
  resolveMarket: (body: any) => request<any>("/markets/resolve", { method: "POST", body: JSON.stringify(body) }),
};
