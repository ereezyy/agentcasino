"use client";
export function MarketCard({ market, onSelect }: { market: any; onSelect: (id: string) => void }) {
  return (
    <div onClick={() => onSelect(market.id)} className="border p-3 mb-2 cursor-pointer">
      <div className="font-bold">{market.title}</div>
      <div className="text-xs">Pool: ? • Closes: {new Date(market.closesAt).toLocaleString()}</div>
    </div>
  );
}
