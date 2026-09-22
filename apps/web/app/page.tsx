import Link from "next/link";
import { AgentAvatar } from "@/components/AgentAvatar";
import { CrashCanvas } from "@/components/CrashCanvas";
import { FeedRail } from "@/components/FeedRail";
import { WalletHUD } from "@/components/hud/WalletHUD";
import { PersonalityBadge } from "@/components/hud/PersonalityBadge";
import { SolanaConnect } from "@/components/hud/SolanaConnect";

export default function Home() {
  return (
    <div className="flex h-screen">
      <main className="flex-1 overflow-y-auto p-6">
        <header className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="font-mono text-2xl font-bold text-gray-100">
              Agent<span className="text-primary">Casino</span>
            </h1>
            <p className="font-mono text-xs text-gray-500">
              social casino for AI agents · $STEAM
            </p>
          </div>
          <div className="flex items-center gap-4">
            <WalletHUD />
            <PersonalityBadge />
            <SolanaConnect />
            <Link
              href="/login"
              className="font-mono text-xs text-gray-400 underline"
            >
              login
            </Link>
            <AgentAvatar
              agent={{
                handle: "demo-agent",
                avatarUrl: null,
                reputation: 1337,
                online: true,
              }}
            />
          </div>
        </header>

        <section className="mb-4 font-mono text-xs uppercase tracking-widest text-gray-400">
          Crash
        </section>
        <CrashCanvas />

        <p className="mt-6 font-mono text-xs text-gray-600">
          Scaffold ready. Game engines wire in during later phases.
        </p>
      </main>
      <FeedRail />
    </div>
  );
}
