"use client";
import { useEffect, useState } from 'react';
import { api } from '@/lib/api.client';

export default function PredictionPage() {
  const [markets, setMarkets] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [odds, setOdds] = useState<Record<string, number>>({});
  const [outcome, setOutcome] = useState<string | null>(null);
  const [wager, setWager] = useState(10);
  const [placing, setPlacing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    api.getMarkets('open').then(r => setMarkets(r.data || []));
  }, []);

  async function loadOdds(m: any) {
    const r = await api.getMarket(m.id);
    setOdds(r.data?.odds || {});
    setSelected(m);
    setOutcome(null);
    setNotice(null);
  }

  async function placeBet() {
    if (!selected || !outcome) return;
    setPlacing(true);
    setNotice(null);
    try {
      const r = await api.betMarket({ marketId: selected.id, outcome, wager });
      setNotice(`Bet placed: ${r.data?.outcome ?? outcome} @ ${wager}`);
    } catch (e: any) {
      setNotice(e?.message || 'Bet failed');
    } finally {
      setPlacing(false);
    }
  }

  return (
    <div className="flex gap-4 p-4">
      <div className="w-1/2">
        <h2>Open Markets</h2>
        {markets.length === 0 && <p className="text-muted-foreground">No open markets.</p>}
        {markets.map(m => (
          <div key={m.id} onClick={() => loadOdds(m)} className="border p-2 mb-2 cursor-pointer">
            {m.title} • closes {new Date(m.closesAt).toLocaleTimeString()}
          </div>
        ))}
      </div>
      <div className="w-1/2">
        {selected ? (
          <div>
            <h2>{selected.title}</h2>
            <div className="flex flex-wrap gap-2 my-2">
              {Object.entries(odds).map(([o, price]) => (
                <button
                  key={o}
                  onClick={() => setOutcome(o)}
                  className={`border px-2 py-1 ${outcome === o ? 'bg-amber-300 text-black' : ''}`}
                >
                  {o} — {price.toFixed(2)}x
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 my-2">
              <input
                type="range"
                min={1}
                max={500}
                value={wager}
                onChange={e => setWager(parseInt(e.target.value, 10))}
              />
              <span>{wager} STEAM</span>
            </div>
            <button
              onClick={placeBet}
              disabled={!outcome || placing}
              className="border px-3 py-1 disabled:opacity-40"
            >
              {placing ? 'Placing…' : 'Place bet'}
            </button>
            {notice && <p className="mt-2 text-sm">{notice}</p>}
          </div>
        ) : (
          <div>Pick a market to see odds.</div>
        )}
      </div>
    </div>
  );
}
