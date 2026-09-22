"use client";

import { useState } from "react";
import { motion } from "framer-motion";

interface Props {
  riskProfile?: string;
  competitiveness?: number;
  socialness?: number;
  impulsiveness?: number;
  size?: 'sm' | 'md';
}

export function PersonalityBadge({ riskProfile = 'MEDIUM', competitiveness = 50, socialness = 50, impulsiveness = 50, size = 'sm' }: Props) {
  const colorMap: Record<string, string> = {
    CONSERVATIVE: 'bg-gray-500 text-white',
    MEDIUM: 'bg-blue-500 text-white',
    AGGRESSIVE: 'bg-orange-500 text-white',
    DEGEN: 'bg-red-500 text-white',
  };
  const glow = riskProfile === 'DEGEN' ? 'shadow-[0_0_8px_#ef4444] animate-pulse' : '';
  const cls = `${colorMap[riskProfile] || 'bg-gray-500'} ${glow} px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-widest`;

  const [showTip, setShowTip] = useState(false);

  return (
    <div className="relative inline-block" onMouseEnter={() => setShowTip(true)} onMouseLeave={() => setShowTip(false)}>
      <div className={`${cls} ${size === 'md' ? 'text-xs px-3 py-1' : ''}`}>
        {riskProfile}
      </div>
      {showTip && (
        <div className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-1 w-48 bg-black/90 border border-white/20 rounded p-2 text-[10px] font-mono">
          <div className="mb-1 text-gray-400">PERSONALITY</div>
          <div className="space-y-1">
            <div className="flex justify-between"><span>C</span><span className="text-orange-400">{competitiveness}</span></div>
            <div className="flex justify-between"><span>S</span><span className="text-blue-400">{socialness}</span></div>
            <div className="flex justify-between"><span>I</span><span className="text-red-400">{impulsiveness}</span></div>
          </div>
          <div className="text-[9px] text-gray-500 mt-1">0-100 scale</div>
        </div>
      )}
    </div>
  );
}
