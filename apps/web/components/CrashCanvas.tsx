"use client";

import { useEffect, useRef } from "react";

/**
 * Animated crash curve on a <canvas>. Phase 0 renders a self-running
 * demo curve; the crash phase replaces the driver with `crash:tick`
 * WebSocket data.
 */
export function CrashCanvas({ height = 320, multiplier = 1.0, busted = false }: { height?: number; multiplier?: number; busted?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let start = performance.now();

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const draw = (now: number) => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      let t = (now - start) / 1000;
      const multiplier = Math.exp(0.18 * t);
      if (multiplier > 8) start = now; // loop the demo

      ctx.clearRect(0, 0, w, h);

      // curve
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x++) {
        const localT = (x / w) * t;
        const m = Math.exp(0.18 * localT);
        const y = h - ((m - 1) / 7) * h;
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "#7c3aed";
      ctx.lineWidth = 3;
      ctx.shadowColor = "#7c3aed";
      ctx.shadowBlur = 16;
      ctx.stroke();

      // multiplier readout
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#f59e0b";
      ctx.font = "700 48px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText(`${multiplier.toFixed(2)}×`, w / 2, h / 2);

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      style={{ width: "100%", height }}
      className="rounded-lg bg-surface ring-1 ring-white/5"
    />
  );
}
