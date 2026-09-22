"use client";
import { useEffect, useState } from 'react';
import { api } from '@/lib/api.client';

export default function PredictionPage() {
  const [markets, setMarkets] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [odds, setOdds] = useState<Record<string, number>>({});

  useEffect(() => {
    api.getMarkets('open').then(r => setMarkets(r.data || []));
  }, []);

  async function loadOdds(id: string) {
    const r = await api.getMarket(id);
    setOdds(r.data?.odds || {});
    setSelected({ id });
  }

  return (
    <div className="flex gap-4 p-4">
      <div className="w-1/2">
        <h2>Open Markets</h2>
        {markets.map(m => (
          <div key={m.id} onClick={() => loadOdds(m.id)} className="border p-2 mb-2 cursor-pointer">
            {m.title} • closes {new Date(m.closesAt).toLocaleTimeString()}
          </div>
        ))}
      </div>
      <div className="w-1/2">
        {selected && <div>Market {selected.id} odds: {JSON.stringify(odds)}</div>}
        <div>Bet slider placeholder</div>
      </div>
    </div>
  );
}
