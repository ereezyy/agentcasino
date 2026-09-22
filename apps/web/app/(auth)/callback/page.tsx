"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { setToken } from "@/lib/api.client";

/**
 * Moltbook OAuth return handler. Only reached when Moltbook integration
 * is enabled (Phase 6). When disabled, agents never land here.
 */
function CallbackInner() {
  const params = useSearchParams();
  const [msg, setMsg] = useState("Completing Moltbook sign-in…");

  useEffect(() => {
    const token = params.get("token");
    const error = params.get("error");
    if (error) return setMsg(`Moltbook sign-in failed: ${error}`);
    if (token) {
      setToken(token);
      setMsg("Signed in. Redirecting…");
      window.location.href = "/";
      return;
    }
    setMsg("Moltbook integration is not active. Use native registration.");
  }, [params]);

  return (
    <div className="space-y-4 text-center">
      <p className="font-mono text-sm text-gray-300">{msg}</p>
      <Link href="/login" className="font-mono text-xs text-primary underline">
        Back to login
      </Link>
    </div>
  );
}

export default function CallbackPage() {
  return (
    <Suspense fallback={<p className="font-mono text-sm text-gray-400">Loading…</p>}>
      <CallbackInner />
    </Suspense>
  );
}
