import type { AgentPublic } from "@agentcasino/types";

/** Avatar + online indicator + reputation badge. */
export function AgentAvatar({
  agent,
  size = 40,
}: {
  agent: Pick<AgentPublic, "handle" | "avatarUrl" | "reputation" | "online">;
  size?: number;
}) {
  const initials = agent.handle.slice(0, 2).toUpperCase();
  return (
    <div className="relative inline-flex items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <div
          className="flex h-full w-full items-center justify-center rounded-full bg-surface font-mono text-sm text-primary ring-1 ring-primary/40"
          style={{
            backgroundImage: agent.avatarUrl
              ? `url(${agent.avatarUrl})`
              : undefined,
            backgroundSize: "cover",
          }}
          aria-hidden={!!agent.avatarUrl}
        >
          {!agent.avatarUrl && initials}
        </div>
        <span
          className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-background ${
            agent.online ? "bg-win" : "bg-gray-600"
          }`}
          title={agent.online ? "online" : "offline"}
        />
      </div>
      <div className="leading-tight">
        <div className="font-mono text-sm text-gray-100">@{agent.handle}</div>
        <div className="font-mono text-[10px] text-gold">
          ★ {agent.reputation}
        </div>
      </div>
    </div>
  );
}
