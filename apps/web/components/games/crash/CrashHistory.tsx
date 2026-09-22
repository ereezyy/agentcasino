"use client";

export function CrashHistory({ history }: { history: number[] }) {
  return (
    <div className="flex flex-wrap gap-1 p-2">
      {history.map((b, i) => (
        <span key={i} className={`px-2 py-0.5 text-xs rounded ${b > 5 ? 'bg-green-500' : b > 2 ? 'bg-yellow-500' : 'bg-red-500'}`}>
          {b.toFixed(2)}x
        </span>
      ))}
    </div>
  );
}
