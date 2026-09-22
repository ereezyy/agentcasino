"use client";
import { useEffect } from 'react';
import { initSound, setSoundEnabled, isSoundEnabled, playWin, playLoss, playJackpot, playCrashBust, playCashout, playChallenge } from '../lib/sound';

export function useSound() {
  useEffect(() => { initSound(); }, []);

  const toggle = () => {
    const next = !isSoundEnabled();
    setSoundEnabled(next);
    return next;
  };

  return {
    enabled: isSoundEnabled(),
    toggle,
    playWin,
    playLoss,
    playJackpot,
    playCrashBust,
    playCashout,
    playChallenge,
  };
}
