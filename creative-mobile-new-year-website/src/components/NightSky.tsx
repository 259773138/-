import { useEffect, useRef } from "react";

type Star = {
  x: number;
  y: number;
  r: number;
  color: string;
  base: number;
  speed: number;
  phase: number;
  glow: boolean;
};

type Shooter = {
  x: number;
  y: number;
  dx: number;
  dy: number;
  speed: number;
  age: number;
  life: number;
  len: number;
};

const TAU = Math.PI * 2;
const STAR_COLORS = ["#f7f0e2", "#ffe4b5", "#f5b95a", "#dfe9ff", "#cfe0ff", "#9ad6cf"];
const STAR_WEIGHTS = [0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5];

function pickStarColor(): string {
  return STAR_COLORS[STAR_WEIGHTS[Math.floor(Math.random() * STAR_WEIGHTS.length)]];
}

/** 固定在页面底层的星空：缓慢明灭 + 偶尔划过的一颗流星。 */
export default function NightSky() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let stars: Star[] = [];
    let shooters: Shooter[] = [];
    let raf = 0;
    let last = 0;
    let nextShoot = 0;
    let staticRaf = 0;

    const buildStars = () => {
      const count = Math.max(64, Math.min(150, Math.round((w * h) / 7600)));
      stars = Array.from({ length: count }, () => {
        const r = 0.45 + Math.pow(Math.random(), 2.1) * 1.5;
        return {
          x: Math.random(),
          y: Math.random(),
          r,
          color: pickStarColor(),
          base: 0.26 + Math.random() * 0.64,
          speed: 0.25 + Math.random() * 1.15,
          phase: Math.random() * TAU,
          glow: r > 1.45,
        };
      });
    };

    const draw = (tSec: number, dt: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      for (const star of stars) {
        const twinkle = 0.62 + 0.38 * Math.sin(tSec * star.speed + star.phase);
        const alpha = star.base * twinkle;
        const px = star.x * w;
        const py = star.y * h;

        if (star.glow) {
          ctx.globalAlpha = alpha * 0.15;
          ctx.fillStyle = star.color;
          ctx.beginPath();
          ctx.arc(px, py, star.r * 4.4, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = star.color;
        ctx.beginPath();
        ctx.arc(px, py, star.r, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (dt > 0 && shooters.length > 0) {
        for (const sh of shooters) {
          sh.age += dt;
          const k = sh.age / sh.life;
          if (k >= 1) continue;
          const headT = sh.age;
          const hx = sh.x + sh.dx * sh.speed * headT;
          const hy = sh.y + sh.dy * sh.speed * headT;
          const tailT = Math.max(0, headT - (sh.len / sh.speed) * (0.45 + 0.55 * k));
          const tx = sh.x + sh.dx * sh.speed * tailT;
          const ty = sh.y + sh.dy * sh.speed * tailT;
          const alpha = Math.sin(Math.PI * k) * 0.9;
          const grad = ctx.createLinearGradient(hx, hy, tx, ty);
          grad.addColorStop(0, `rgba(255,244,220,${alpha.toFixed(3)})`);
          grad.addColorStop(1, "rgba(255,244,220,0)");
          ctx.globalAlpha = 1;
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = "#fff6e4";
          ctx.beginPath();
          ctx.arc(hx, hy, 1.5, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        shooters = shooters.filter((sh) => sh.age < sh.life);
      }
    };

    const spawnShooter = (tSec: number) => {
      const angle = ((18 + Math.random() * 16) * Math.PI) / 180;
      shooters.push({
        x: w * (Math.random() * 0.7 - 0.05),
        y: h * (0.02 + Math.random() * 0.28),
        dx: Math.cos(angle),
        dy: Math.sin(angle),
        speed: 520 + Math.random() * 240,
        age: 0,
        life: 0.9,
        len: 120 + Math.random() * 80,
      });
      nextShoot = tSec + 8 + Math.random() * 9;
    };

    const loop = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      const tSec = now / 1000;
      if (tSec > nextShoot && shooters.length < 2) spawnShooter(tSec);
      draw(tSec, dt);
      raf = requestAnimationFrame(loop);
    };

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      buildStars();
      if (reduce) {
        cancelAnimationFrame(staticRaf);
        staticRaf = requestAnimationFrame(() => draw(0, 0));
      }
    };

    resize();
    window.addEventListener("resize", resize);

    if (!reduce) {
      nextShoot = 6 + Math.random() * 7;
      last = 0;
      raf = requestAnimationFrame(loop);
    }

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(raf);
      cancelAnimationFrame(staticRaf);
    };
  }, []);

  return <canvas ref={ref} className="night-sky" aria-hidden="true" />;
}
