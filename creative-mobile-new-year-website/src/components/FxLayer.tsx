import { useEffect, useRef } from "react";
import { FX_EVENT, GOLD_COLORS, type FxDetail } from "@/lib/fx";

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
  drag: number;
};

/** 全屏透明粒子层：撕纸、盖章、点灯、轻点夜空时的金箔星屑都在这里画。 */
export default function FxLayer() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = window.innerWidth;
    let h = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let particles: Particle[] = [];
    let raf = 0;
    let last = 0;
    let running = false;

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
    };

    const frame = (now: number) => {
      const dt = last ? Math.min(0.045, (now - last) / 1000) : 0.016;
      last = now;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";

      for (const p of particles) {
        p.life -= dt;
        if (p.life <= 0) continue;

        const damp = Math.exp(-p.drag * dt);
        p.vx *= damp;
        p.vy = p.vy * damp + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const k = p.life / p.maxLife;
        const alpha = Math.min(1, k * 1.35);

        ctx.fillStyle = p.color;
        ctx.globalAlpha = alpha * 0.26;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 + (1 - k) * 2.0), 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.45 + k * 0.55), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      particles = particles.filter((p) => p.life > 0);

      if (particles.length > 0) {
        raf = requestAnimationFrame(frame);
      } else {
        running = false;
        last = 0;
        ctx.clearRect(0, 0, w, h);
      }
    };

    const start = () => {
      if (running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(frame);
    };

    const onFx = (event: Event) => {
      const detail = (event as CustomEvent<FxDetail>).detail;
      if (!detail) return;
      const o = detail.options ?? {};

      const countBase = o.count ?? 16;
      const count = reduce ? Math.max(3, Math.round(countBase * 0.4)) : countBase;
      const speedScale = (o.power ?? 4) * 68;
      const directional = o.angle !== undefined || o.spread !== undefined;
      const angle = o.angle ?? -Math.PI / 2;
      const spread = o.spread ?? Math.PI * 2;
      const colors = o.colors && o.colors.length > 0 ? o.colors : GOLD_COLORS;
      const lifeBase = o.life ?? 1.1;
      const gravity = o.gravity ?? 130;
      const drag = o.drag ?? 1.3;
      const sizeBase = o.size ?? 1.5;

      for (let i = 0; i < count; i += 1) {
        if (particles.length > 480) particles.shift();
        const a = directional
          ? angle + (Math.random() - 0.5) * spread
          : Math.random() * Math.PI * 2;
        const speed = speedScale * (0.3 + Math.random() * 0.7);
        const maxLife = lifeBase * (0.65 + Math.random() * 0.6);
        particles.push({
          x: detail.x + (Math.random() - 0.5) * 8,
          y: detail.y + (Math.random() - 0.5) * 8,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: maxLife,
          maxLife,
          size: sizeBase * (0.5 + Math.random() * 1.1),
          color: colors[Math.floor(Math.random() * colors.length)],
          gravity,
          drag,
        });
      }
      start();
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener(FX_EVENT, onFx);

    return () => {
      cancelAnimationFrame(raf);
      running = false;
      window.removeEventListener("resize", resize);
      window.removeEventListener(FX_EVENT, onFx);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      className="fixed inset-0 h-full w-full"
      style={{ zIndex: 85, pointerEvents: "none" }}
      aria-hidden="true"
    />
  );
}
