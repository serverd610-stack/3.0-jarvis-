import React, { useEffect, useRef, useState } from 'react';
import { ARC_OBSIDIAN_IMG, SUIT_HOLOGRAM_IMG } from '../data/defaults';
import type { AssistantState, HudMode } from '../types/jarvis';

interface ArcHudCanvasProps {
  mode: HudMode;
  assistantState: AssistantState;
  onModeChange: (mode: HudMode) => void;
  audioLevel?: number;
}

const MODE_LABELS: Array<{ id: HudMode; label: string }> = [
  { id: 'arc', label: 'Arc Core' },
  { id: 'suit', label: 'Suit' },
  { id: 'radar', label: 'Radar' },
];

const STATE_COPY: Record<AssistantState, string> = {
  idle: 'Standby',
  listening: 'Listening',
  thinking: 'Processing',
  speaking: 'Speaking',
};

export function ArcHudCanvas({ mode, assistantState, onModeChange, audioLevel = 0 }: ArcHudCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const [coords, setCoords] = useState({ az: 0, el: 0 });
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let t = 0;

    const radarBlips = [
      { angle: 0.7, dist: 0.42, label: 'NODE A' },
      { angle: 2.2, dist: 0.68, label: 'SYNC' },
      { angle: 3.9, dist: 0.54, label: 'SENTRY' },
      { angle: 5.3, dist: 0.34, label: 'VOICE' },
    ];

    const resize = () => {
      const parent = containerRef.current;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (containerRef.current) ro.observe(containerRef.current);

    const draw = () => {
      const parent = containerRef.current;
      if (!parent) return;
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      const cx = w / 2 + pointerRef.current.x * 8;
      const cy = h / 2 + pointerRef.current.y * 8;
      const radius = Math.min(w, h) * 0.4;

      const speedMult =
        assistantState === 'thinking' ? 2.4 : assistantState === 'speaking' ? 1.5 : assistantState === 'listening' ? 1.8 : 1;
      if (!prefersReduced) {
        t += 0.008 * speedMult;
      }

      const accent =
        assistantState === 'listening'
          ? '245, 158, 11'
          : assistantState === 'thinking'
            ? '56, 189, 248'
            : assistantState === 'speaking'
              ? '125, 211, 252'
              : '56, 189, 248';

      ctx.clearRect(0, 0, w, h);

      // Subtle concentric drafting crosshair
      ctx.strokeStyle = `rgba(148, 163, 184, 0.1)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - radius * 1.15, cy);
      ctx.lineTo(cx + radius * 1.15, cy);
      ctx.moveTo(cx, cy - radius * 1.15);
      ctx.lineTo(cx, cy + radius * 1.15);
      ctx.stroke();

      if (mode === 'arc') {
        // Outer calibrated vernier ring
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * 0.45);
        for (let i = 0; i < 72; i++) {
          const a = (i / 72) * Math.PI * 2;
          const major = i % 6 === 0;
          const r1 = radius * (major ? 0.94 : 0.98);
          const r2 = radius * 1.05;
          ctx.strokeStyle = major ? `rgba(${accent}, 0.55)` : 'rgba(148, 163, 184, 0.18)';
          ctx.lineWidth = major ? 1.5 : 1;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
          ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
          ctx.stroke();
        }
        ctx.restore();

        // Segmented inner arc rings
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-t * 0.75);
        ctx.strokeStyle = `rgba(${accent}, 0.48)`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const start = i * ((Math.PI * 2) / 3) + 0.18;
          ctx.beginPath();
          ctx.arc(0, 0, radius * 0.84, start, start + 1.35);
          ctx.stroke();
        }
        ctx.restore();

        // Dynamic audio / state pulse ring
        const pulseBase =
          assistantState === 'idle'
            ? 0.012
            : assistantState === 'listening'
              ? 0.04
              : assistantState === 'speaking'
                ? 0.03 + audioLevel * 0.06
                : 0.025;
        const pulse = Math.sin(t * 5) * pulseBase;
        ctx.strokeStyle = `rgba(${accent}, ${assistantState === 'idle' ? 0.22 : 0.6})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(cx, cy, radius * (0.72 + pulse), 0, Math.PI * 2);
        ctx.stroke();

        // Outer fine orbit
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 1.12, 0, Math.PI * 2);
        ctx.stroke();

        // Radial audio bars when listening or speaking
        if (assistantState === 'listening' || assistantState === 'speaking') {
          ctx.save();
          ctx.translate(cx, cy);
          const bars = 48;
          for (let i = 0; i < bars; i++) {
            const a = (i / bars) * Math.PI * 2;
            const wave = Math.abs(Math.sin(t * 7 + i * 0.55));
            const len = 6 + wave * (14 + audioLevel * 18);
            const r0 = radius * 1.07;
            ctx.strokeStyle = `rgba(${accent}, ${0.35 + wave * 0.55})`;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
            ctx.lineTo(Math.cos(a) * (r0 + len), Math.sin(a) * (r0 + len));
            ctx.stroke();
          }
          ctx.restore();
        }
      } else if (mode === 'suit') {
        // Horizontal calibration scanline over schematic suit
        const scanY = cy - radius * 1.05 + ((Math.sin(t * 1.2) + 1) / 2) * (radius * 2.1);
        const grad = ctx.createLinearGradient(0, scanY - 18, 0, scanY + 18);
        grad.addColorStop(0, `rgba(${accent}, 0)`);
        grad.addColorStop(0.5, `rgba(${accent}, 0.18)`);
        grad.addColorStop(1, `rgba(${accent}, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(cx - radius * 0.95, scanY - 18, radius * 1.9, 36);

        ctx.strokeStyle = `rgba(${accent}, 0.45)`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - radius * 0.95, scanY);
        ctx.lineTo(cx + radius * 0.95, scanY);
        ctx.stroke();

        // Corner drafting brackets
        const bw = radius * 0.92;
        const bh = radius * 1.08;
        const len = 16;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1.5;
        const corners = [
          [cx - bw, cy - bh, 1, 1],
          [cx + bw, cy - bh, -1, 1],
          [cx - bw, cy + bh, 1, -1],
          [cx + bw, cy + bh, -1, -1],
        ];
        corners.forEach(([x, y, dx, dy]) => {
          ctx.beginPath();
          ctx.moveTo(x, y + dy * len);
          ctx.lineTo(x, y);
          ctx.lineTo(x + dx * len, y);
          ctx.stroke();
        });
      } else {
        // Radar sweep mode
        [0.33, 0.66, 1.0].forEach((frac) => {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cx, cy, radius * frac, 0, Math.PI * 2);
          ctx.stroke();
        });

        const sweepAngle = t * 1.4;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(sweepAngle);
        const sweepGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, radius);
        sweepGrad.addColorStop(0, `rgba(${accent}, 0.04)`);
        sweepGrad.addColorStop(1, `rgba(${accent}, 0.24)`);
        ctx.fillStyle = sweepGrad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radius, -0.5, 0);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = `rgba(${accent}, 0.8)`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(radius, 0);
        ctx.stroke();
        ctx.restore();

        // Blips illuminate when sweep passes
        radarBlips.forEach((blip) => {
          const bx = cx + Math.cos(blip.angle) * radius * blip.dist;
          const by = cy + Math.sin(blip.angle) * radius * blip.dist;
          const normSweep = ((sweepAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          const diff = ((normSweep - blip.angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
          const intensity = diff < 1.8 ? 1 - diff / 1.8 : 0.2;

          ctx.fillStyle = `rgba(${accent}, ${0.25 + intensity * 0.75})`;
          ctx.beginPath();
          ctx.arc(bx, by, 3.2 + intensity * 1.8, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = `rgba(${accent}, ${intensity * 0.5})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(bx, by, 8 + (1 - intensity) * 4, 0, Math.PI * 2);
          ctx.stroke();

          ctx.font = '500 10px "IBM Plex Mono", monospace';
          ctx.fillStyle = `rgba(226, 232, 240, ${0.4 + intensity * 0.6})`;
          ctx.fillText(blip.label, bx + 11, by + 3);
        });
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [mode, assistantState, audioLevel]);

  const handlePointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    pointerRef.current = { x: nx, y: ny };
    setCoords({ az: Math.round(nx * 180), el: Math.round(-ny * 90) });
  };

  const handlePointerLeave = () => {
    pointerRef.current = { x: 0, y: 0 };
    setCoords({ az: 0, el: 0 });
  };

  return (
    <div className="flex flex-col h-full bg-[#0E131D] border border-[#1E293B] rounded-xl overflow-hidden">
      <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#1E293B]">
        <div className="flex items-center gap-2 text-xs font-mono text-slate-400 tabular-nums whitespace-nowrap">
          <span className="text-slate-200 font-medium">{STATE_COPY[assistantState]}</span>
          <span aria-hidden="true">·</span>
          <span>AZ {coords.az}°</span>
          <span aria-hidden="true">/</span>
          <span>EL {coords.el}°</span>
        </div>

        <div className="flex items-center gap-1 p-0.5 bg-[#080B11] border border-[#1E293B] rounded-lg">
          {MODE_LABELS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onModeChange(item.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                mode === item.id
                  ? 'bg-[#172235] text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={containerRef}
        onMouseMove={handlePointerMove}
        onMouseLeave={handlePointerLeave}
        className="relative flex-1 min-h-[300px] lg:min-h-[420px] flex items-center justify-center bg-[#080B11] cursor-crosshair overflow-hidden select-none"
      >
        {mode === 'arc' && !imgFailed.arc && (
          <img
            src={ARC_OBSIDIAN_IMG}
            alt="Machined obsidian Arc Reactor optical core"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed((prev) => ({ ...prev, arc: true }))}
            className={`w-[54%] max-w-[260px] aspect-square object-cover rounded-full opacity-90 pointer-events-none transition-transform duration-300 ${
              assistantState === 'thinking' ? 'scale-105' : assistantState === 'speaking' ? 'scale-[1.03]' : 'scale-100'
            }`}
            style={{
              maskImage: 'radial-gradient(circle, black 55%, transparent 96%)',
              WebkitMaskImage: 'radial-gradient(circle, black 55%, transparent 96%)',
            }}
          />
        )}

        {mode === 'suit' && !imgFailed.suit && (
          <img
            src={SUIT_HOLOGRAM_IMG}
            alt="Minimalist technical wireframe suit blueprint"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed((prev) => ({ ...prev, suit: true }))}
            className="h-[82%] max-h-[420px] w-auto object-contain opacity-90 pointer-events-none mix-blend-screen"
          />
        )}

        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

        <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between text-[11px] font-mono text-slate-500 pointer-events-none">
          <span>{mode === 'arc' ? 'Optical Core' : mode === 'suit' ? 'Exosuit Schematic' : 'Proximity Sweep'}</span>
          <span className="tabular-nums">Interactive HUD</span>
        </div>
      </div>
    </div>
  );
}
