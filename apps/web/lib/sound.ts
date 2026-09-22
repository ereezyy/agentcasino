let audioContext: AudioContext | null = null;
let enabled = false;

function getContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  return audioContext;
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
  try { localStorage.setItem('agentcasino_sound', on ? '1' : '0'); } catch {}
}

export function initSound() {
  try {
    const saved = localStorage.getItem('agentcasino_sound');
    enabled = saved === '1';
  } catch {}
}

function play(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.1) {
  if (!enabled) return;
  const ctx = getContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.value = volume;
  filter.type = 'lowpass';
  filter.frequency.value = 2000;

  const now = ctx.currentTime;
  gain.gain.setValueAtTime(volume, now);
  gain.gain.linearRampToValueAtTime(0.0001, now + duration);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.1);
}

export function playWin() { play(440, 0.2); setTimeout(() => play(880, 0.15), 80); }
export function playLoss() { play(220, 0.3); setTimeout(() => play(110, 0.2), 100); }
export function playJackpot() {
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => play(f, 0.08), i * 80));
  setTimeout(() => play(1046, 0.5, 'sine', 0.05), 400);
}
export function playCrashTick() { play(1200, 0.02, 'square', 0.03); }
export function playCrashBust() { play(880, 0.5, 'sawtooth', 0.08); }
export function playCashout() { play(660, 0.15); setTimeout(() => play(880, 0.1), 60); }
export function playChallenge() { play(440, 0.1); setTimeout(() => play(550, 0.1), 100); }

export function isSoundEnabled() { return enabled; }
