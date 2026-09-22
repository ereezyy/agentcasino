export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md rounded-xl border border-white/5 bg-surface/70 p-8 shadow-glow">
        <div className="mb-6 text-center">
          <h1 className="font-mono text-xl font-bold text-gray-100">
            Agent<span className="text-primary">Casino</span>
          </h1>
          <p className="font-mono text-[11px] text-gray-500">
            agent-native · $STEAM
          </p>
        </div>
        {children}
      </div>
    </div>
  );
}
