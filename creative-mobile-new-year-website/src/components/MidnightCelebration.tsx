import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { sound } from "@/lib/audio";
import { GOLD_COLORS, haptic } from "@/lib/fx";

type Firework = {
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

const FW_PALETTE = ["#f5b95a", "#ffd79a", "#fff3d6", "#f7f0e2", "#9ad6cf", "#e9a23b"];

type ScheduledBurst = {
  t: number;
  x: number;
  y: number;
  palette: string[];
  count: number;
  power: number;
};

const PLAN: ScheduledBurst[] = [
  { t: 420, x: 0.5, y: 0.3, palette: GOLD_COLORS, count: 72, power: 1.2 },
  { t: 980, x: 0.2, y: 0.26, palette: FW_PALETTE, count: 46, power: 0.95 },
  { t: 1500, x: 0.8, y: 0.22, palette: FW_PALETTE, count: 50, power: 1.0 },
  { t: 2160, x: 0.34, y: 0.4, palette: GOLD_COLORS, count: 46, power: 0.9 },
  { t: 2820, x: 0.68, y: 0.36, palette: FW_PALETTE, count: 52, power: 1.0 },
  { t: 3560, x: 0.5, y: 0.2, palette: GOLD_COLORS, count: 60, power: 1.1 },
  { t: 4380, x: 0.16, y: 0.34, palette: FW_PALETTE, count: 44, power: 0.9 },
  { t: 5140, x: 0.84, y: 0.3, palette: GOLD_COLORS, count: 48, power: 0.95 },
  { t: 5980, x: 0.42, y: 0.26, palette: FW_PALETTE, count: 46, power: 0.9 },
  { t: 6760, x: 0.62, y: 0.24, palette: FW_PALETTE, count: 42, power: 0.85 },
];

/**
 * 零点整才会自己出现的祝庆层。
 * 不铺满爆炸烟花：细金线与星屑在夜空里慢慢绽开，轻点还能再放一朵。
 */
export default function MidnightCelebration({ onClose }: { onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    sound.play("midnight");
    haptic([12, 70, 22]);

    const canvas = canvasRef.current;
    const hit = hitRef.current;
    if (!canvas || !hit) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let particles: Firework[] = [];
    let raf = 0;
    let last = 0;
    let live = true;
    const timers: number[] = [];

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
    };

    const burstAt = (
      x: number,
      y: number,
      palette: string[],
      count = 48,
      power = 1
    ) => {
      for (let i = 0; i < count; i += 1) {
        if (particles.length > 760) particles.shift();
        const angle = Math.random() * Math.PI * 2;
        const ring = i < count * 0.35 ? 0.92 : 0.5;
        const speed = (0.22 + Math.random() * 0.78) * 250 * power * ring;
        const maxLife = 0.9 + Math.random() * 0.9;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: maxLife,
          maxLife,
          size: 0.8 + Math.random() * 1.7,
          color: palette[Math.floor(Math.random() * palette.length)],
          gravity: 58,
          drag: 1.15,
        });
      }
    };

    resize();
    window.addEventListener("resize", resize);

    const onTap = (event: PointerEvent) => {
      if (reduce) return;
      burstAt(event.clientX, event.clientY, FW_PALETTE, 42, 0.95);
      sound.play("spark");
    };
    hit.addEventListener("pointerdown", onTap);

    if (!reduce) {
      const frame = (now: number) => {
        if (!live) return;
        const dt = last ? Math.min(0.045, (now - last) / 1000) : 0.016;
        last = now;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = "rgba(0,0,0,0.15)";
        ctx.fillRect(0, 0, w, h);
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
          const alpha = Math.min(1, k * 1.3);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha * 0.22;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
        particles = particles.filter((p) => p.life > 0);
        raf = requestAnimationFrame(frame);
      };

      raf = requestAnimationFrame(frame);

      for (const item of PLAN) {
        timers.push(
          window.setTimeout(() => {
            if (live) burstAt(w * item.x, h * item.y, item.palette, item.count, item.power);
          }, item.t)
        );
      }
    }

    return () => {
      live = false;
      cancelAnimationFrame(raf);
      for (const id of timers) window.clearTimeout(id);
      window.removeEventListener("resize", resize);
      hit.removeEventListener("pointerdown", onTap);
    };
  }, []);

  return (
    <motion.div
      className="celebration"
      role="dialog"
      aria-modal="true"
      aria-label="零点跨年祝福"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
    >
      <canvas ref={canvasRef} className="celebration-canvas" aria-hidden="true" />
      <div ref={hitRef} className="celebration-hit" aria-hidden="true" />
      <p className="celebration-hint">轻点夜空 · 替新年放一朵</p>

      <div className="celebration-content">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55, duration: 0.9, ease: [0.22, 0.9, 0.24, 1] }}
        >
          <p className="celebration-kicker">2027 · 00:00</p>
          <h2 className="celebration-title">
            新年快乐，
            <br />
            吕月欣。
          </h2>
          <p className="celebration-text">
            旧的一页已经翻过去了。
            <br />
            新的一年，愿你心里有光，脚下有路。
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.05, duration: 0.7 }}
        >
          <button type="button" className="btn-gold" onClick={onClose}>
            嗯，新年快乐
          </button>
        </motion.div>
      </div>
    </motion.div>
  );
}
