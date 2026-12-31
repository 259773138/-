import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { sound } from "@/lib/audio";
import { GOLD_COLORS, haptic } from "@/lib/fx";

/* ------------------------------------------------------------------ */
/*  零点烟花大秀                                                        */
/*  第一个大烟花独自升空、炸出「吕月欣 · 新年快乐」                     */
/*  之后一排一排的小烟花连续发射爆炸，每朵炸出一个四字祝福               */
/* ------------------------------------------------------------------ */

const GOLD = GOLD_COLORS;
const MINT = ["#9ad6cf", "#d7f3ec", "#eafff9", "#7bc0ba"];
const ROSE = ["#ffb7a0", "#ffd6c2", "#f5b95a", "#fff0dd"];
const ICE = ["#cfe4ff", "#ffffff", "#9ad6cf", "#ffe6b8"];
const WARM = ["#f5b95a", "#ffd79a", "#fff3d6", "#e9a23b", "#ffcf6b"];
const SPARK = ["#ffffff", "#fff3d6", "#ffd79a"];

/** 18 个四字祝福，六排 × 三朵 */
const WORDS = [
  "天天开心", "万事如意", "蒸蒸日上",
  "平安顺遂", "所求皆愿", "所行坦途",
  "好吃好睡", "前程似锦", "笑口常开",
  "岁岁平安", "有光有梦", "自在从容",
  "好运连连", "星光满载", "得偿所愿",
  "心有所喜", "日日是好", "被爱包围",
];

type BurstKind = "peony" | "ring" | "willow" | "crackle" | "palm" | "double";

type BurstSpec = {
  x: number;
  y: number;
  kind: BurstKind;
  palette: string[];
  count: number;
  power: number;
};

type Rocket = {
  x0: number;
  x1: number;
  y1: number;
  t0: number;
  fly: number;
  color: string;
  spec: BurstSpec;
  big?: boolean;
  word?: string;
  wobble: number;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  sprite: HTMLCanvasElement;
  gravity: number;
  drag: number;
  seed: number;
  flick: boolean;
};

type Wave = {
  x: number;
  y: number;
  life: number;
  max: number;
  power: number;
  color: string;
};

type WordReveal = { id: number; text: string; x: number; y: number };

const MAX_PARTICLES = 2800;
const SPRITES = new Map<string, HTMLCanvasElement>();

function hexToRgba(hex: string, alpha: number): string {
  const value = hex.replace("#", "");
  const full = value.length === 3
    ? value.split("").map((c) => c + c).join("")
    : value;
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** 预生成柔光星点贴图，比逐帧 shadowBlur 快得多，光晕也更漂亮 */
function spriteFor(color: string): HTMLCanvasElement {
  const cached = SPRITES.get(color);
  if (cached) return cached;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d");
  if (g) {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.1, color);
    grad.addColorStop(0.3, hexToRgba(color, 0.45));
    grad.addColorStop(0.65, hexToRgba(color, 0.1));
    grad.addColorStop(1, hexToRgba(color, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  }
  SPRITES.set(color, c);
  return c;
}

export default function MidnightCelebration({ onClose }: { onClose: () => void }) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);
  const hitRef = useRef<HTMLDivElement | null>(null);

  const [runId, setRunId] = useState(0);
  const [hero, setHero] = useState(false);
  const [words, setWords] = useState<WordReveal[]>([]);
  const [phase, setPhase] = useState<"opening" | "show" | "finale" | "done">("opening");
  const [audioReady, setAudioReady] = useState<boolean>(() => sound.isRunning());

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const flashEl = flashRef.current;
    const hit = hitRef.current;
    if (!root || !canvas || !flashEl || !hit) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const startedAt = performance.now();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let last = 0;
    let live = true;
    let shake = 0;
    let flash = 0;
    let rainUntil = 0;
    let lastLaunchSound = 0;
    let wordId = 0;
    const timers: number[] = [];
    let particles: Particle[] = [];
    let rockets: Rocket[] = [];
    let waves: Wave[] = [];

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
    };
    resize();
    window.addEventListener("resize", resize);

    const later = (fn: () => void, ms: number) => {
      timers.push(window.setTimeout(() => { if (live) fn(); }, ms));
    };

    const push = (p: Particle) => {
      if (particles.length >= MAX_PARTICLES) return;
      particles.push(p);
    };

    /** 一次爆炸：多种花型 + 冲击波 + 闪光 + 震动 */
    const burst = (spec: BurstSpec, opts: { big?: boolean; quiet?: boolean } = {}) => {
      const scale = reduce ? 0.38 : 1;
      const count = Math.round(spec.count * scale);
      const { x, y, kind, palette, power } = spec;

      waves.push({ x, y, life: opts.big ? 1.5 : 0.85, max: opts.big ? 1.5 : 0.85, power: (opts.big ? 2.3 : 1.15) * power, color: opts.big ? "#ffe6b8" : palette[0] });
      if (opts.big) {
        waves.push({ x, y, life: 1.1, max: 1.1, power: 1.5 * power, color: "#f5b95a" });
      }
      flash = Math.max(flash, opts.big ? 1 : 0.3);
      if (!reduce) shake = Math.max(shake, opts.big ? 18 : 5.5);

      if (!opts.quiet) {
        sound.play(opts.big ? "bigboom" : "boom");
        haptic(opts.big ? [22, 46, 18] : 7);
      }

      for (let i = 0; i < count; i += 1) {
        let angle = Math.random() * Math.PI * 2;
        let speed = (0.55 + Math.random() * 0.45) * 235 * power;
        let gravity = 62;
        let drag = 1.05;
        let max = 1.15 + Math.random() * 0.95;
        let size = 3.4 + Math.random() * 3.4;
        let color = palette[Math.floor(Math.random() * palette.length)];
        let flick = false;

        switch (kind) {
          case "ring": {
            angle = (i / Math.max(1, count)) * Math.PI * 2;
            speed = 215 * power * (0.94 + Math.random() * 0.12);
            gravity = 34;
            drag = 0.8;
            break;
          }
          case "willow": {
            speed = (0.35 + Math.random() * 0.55) * 165 * power;
            gravity = 118;
            drag = 0.48;
            max = 2.4 + Math.random() * 1.5;
            size = 3 + Math.random() * 2.6;
            color = GOLD[Math.floor(Math.random() * GOLD.length)];
            break;
          }
          case "crackle": {
            speed = (0.3 + Math.random() * 0.9) * 185 * power;
            max = 0.32 + Math.random() * 0.5;
            size = 1.8 + Math.random() * 2.2;
            color = SPARK[Math.floor(Math.random() * SPARK.length)];
            flick = true;
            drag = 1.6;
            break;
          }
          case "palm": {
            const arm = i % 7;
            angle = (arm / 7) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
            speed = (0.5 + Math.random() * 0.5) * 265 * power;
            gravity = 74;
            drag = 0.72;
            max = 1.7 + Math.random() * 0.9;
            break;
          }
          case "double": {
            const inner = i > count * 0.55;
            if (inner) {
              speed = (0.25 + Math.random() * 0.4) * 180 * power;
              color = ICE[Math.floor(Math.random() * ICE.length)];
              size *= 0.8;
            } else {
              speed = (0.65 + Math.random() * 0.45) * 260 * power;
              color = GOLD[Math.floor(Math.random() * GOLD.length)];
            }
            gravity = 58;
            drag = 0.9;
            break;
          }
          default:
            break;
        }

        push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed * (kind === "ring" ? 0.58 : 1),
          life: max,
          max,
          size,
          sprite: spriteFor(color),
          gravity,
          drag,
          seed: Math.random() * 6.28,
          flick,
        });
      }
    };

    /** 一发火箭：从底部升空，按设定时间到达目标点后爆炸 */
    const launch = (
      spec: BurstSpec,
      opts: { fly?: number; big?: boolean; word?: string; silent?: boolean } = {}
    ) => {
      const now = performance.now();
      if (!opts.silent && now - lastLaunchSound > 95) {
        sound.play("launch");
        lastLaunchSound = now;
      }
      rockets.push({
        x0: spec.x + (Math.random() - 0.5) * 14,
        x1: spec.x,
        y1: spec.y,
        t0: now,
        fly: opts.fly ?? 950,
        color: spec.palette[0],
        spec,
        big: opts.big,
        word: opts.word,
        wobble: Math.random() * 6.28,
      });
    };

    const addWord = (text: string, x: number, y: number) => {
      const id = ++wordId;
      setWords((list) => [...list, { id, text, x: (x / w) * 100, y: (y / h) * 100 }]);
      later(() => setWords((list) => list.filter((item) => item.id !== id)), 2700);
    };

    const frame = (now: number) => {
      if (!live) return;
      const dt = last ? Math.min(0.045, (now - last) / 1000) : 0.016;
      last = now;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = `rgba(0,0,0,${Math.min(0.6, dt * 7.2)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";

      /* 火箭升空与到点爆炸 */
      const stillFlying: Rocket[] = [];
      for (const r of rockets) {
        const p = (now - r.t0) / r.fly;
        if (p >= 1) {
          burst(r.spec, { big: r.big });
          if (r.big) {
            setHero(true);
            later(() => setHero(false), 3900);
            // 大烟花自带多层：白色闪爆 + 金色柳枝 + 环形 + 碎金
            burst({ x: r.spec.x, y: r.spec.y, kind: "crackle", palette: SPARK, count: 150, power: 1.25 }, { quiet: true });
            burst({ x: r.spec.x, y: r.spec.y, kind: "willow", palette: GOLD, count: 90, power: 1.15 }, { quiet: true });
            burst({ x: r.spec.x, y: r.spec.y, kind: "ring", palette: WARM, count: 80, power: 1.1 }, { quiet: true });
            flash = 1;
          }
          if (r.word) addWord(r.word, r.spec.x, r.spec.y);
          continue;
        }
        const ease = 1 - Math.pow(1 - p, 2.05);
        const y = h + 26 + (r.y1 - h - 26) * ease;
        const x = r.x0 + (r.x1 - r.x0) * ease + Math.sin(p * 8 + r.wobble) * (1 - p) * 9;
        const sprite = spriteFor(r.color);
        const size = r.big ? 30 : 19;
        ctx.globalAlpha = 0.95;
        ctx.drawImage(sprite, x - size, y - size, size * 2, size * 2);
        // 火箭尾迹
        for (let i = 0; i < (reduce ? 1 : 2); i += 1) {
          push({
            x: x + (Math.random() - 0.5) * 4,
            y: y + 6 + Math.random() * 14,
            vx: (Math.random() - 0.5) * 26,
            vy: 40 + Math.random() * 90,
            life: 0.42 + Math.random() * 0.35,
            max: 0.8,
            size: 1.6 + Math.random() * 2,
            sprite: spriteFor(SPARK[i % SPARK.length]),
            gravity: 30,
            drag: 2.4,
            seed: Math.random() * 6.28,
            flick: true,
          });
        }
        stillFlying.push(r);
      }
      rockets = stillFlying;

      /* 冲击波环 */
      for (const wave of waves) {
        wave.life -= dt;
        if (wave.life <= 0) continue;
        const t = 1 - wave.life / wave.max;
        const radius = 12 + t * 165 * wave.power;
        ctx.globalAlpha = (1 - t) * (1 - t) * 0.5;
        ctx.strokeStyle = wave.color;
        ctx.lineWidth = Math.max(0.5, 3.2 * (1 - t));
        ctx.beginPath();
        ctx.arc(wave.x, wave.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      waves = waves.filter((item) => item.life > 0);

      /* 星屑粒子 */
      for (const p of particles) {
        p.life -= dt;
        if (p.life <= 0) continue;
        const damp = Math.exp(-p.drag * dt);
        p.vx *= damp;
        p.vy = p.vy * damp + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const k = p.life / p.max;
        const twinkle = p.flick ? 0.55 + 0.45 * Math.sin(now / 42 + p.seed) : 1;
        ctx.globalAlpha = Math.min(1, k * 1.25) * twinkle;
        const size = p.size * (0.7 + k * 0.5);
        ctx.drawImage(p.sprite, p.x - size, p.y - size, size * 2, size * 2);
      }
      particles = particles.filter((p) => p.life > 0);

      /* 尾声金色星雨 */
      if (!reduce && now < rainUntil) {
        for (let i = 0; i < 3; i += 1) {
          push({
            x: Math.random() * w,
            y: -12,
            vx: (Math.random() - 0.5) * 30,
            vy: 60 + Math.random() * 120,
            life: 2.6 + Math.random() * 2.2,
            max: 4.8,
            size: 1.6 + Math.random() * 2.4,
            sprite: spriteFor(GOLD[Math.floor(Math.random() * GOLD.length)]),
            gravity: 12,
            drag: 0.1,
            seed: Math.random() * 6.28,
            flick: false,
          });
        }
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";

      /* 闪光与镜头震动（作用于整个舞台，文字与画布一起抖） */
      flash = Math.max(0, flash - dt * 2.6);
      flashEl.style.opacity = String(Math.min(0.72, flash * 0.72));
      shake = Math.max(0, shake - dt * 34);
      if (shake > 0.15) {
        root.style.transform = `translate3d(${(Math.random() - 0.5) * shake}px,${(Math.random() - 0.5) * shake}px,0)`;
      } else if (root.style.transform) {
        root.style.transform = "";
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    /* ---------------------------------------------------------------- */
    /*  演出脚本                                                        */
    /* ---------------------------------------------------------------- */
    setPhase("opening");
    setHero(false);
    setWords([]);
    sound.play("midnight");
    haptic([12, 70, 22]);

    // 一、唯一的大烟花：独自升空，独自炸开
    later(() => {
      setPhase("show");
      const x = w / 2;
      const y = h * 0.36;
      launch(
        { x, y, kind: "double", palette: GOLD, count: reduce ? 90 : 260, power: 1.42 },
        { fly: 1350, big: true }
      );
    }, 700);

    // 二、六排小烟花连续发射，每朵炸出一个四字祝福
    const ROWS = 6;
    const KINDS: BurstKind[] = ["peony", "ring", "palm", "willow", "double", "crackle"];
    const PALETTES = [GOLD, ICE, ROSE, WARM, MINT, GOLD];
    for (let row = 0; row < ROWS; row += 1) {
      const base = 5700 + row * 1720;
      const xs = row % 2 === 0 ? [0.18, 0.5, 0.82] : [0.14, 0.5, 0.86];
      xs.forEach((fx, i) => {
        const delay = base + i * 145;
        later(() => {
          const y = h * (0.2 + ((row + i) % 3) * 0.085);
          launch(
            {
              x: w * fx,
              y,
              kind: KINDS[(row + i) % KINDS.length],
              palette: PALETTES[(row + i) % PALETTES.length],
              count: 74,
              power: 0.98,
            },
            { fly: 880 + i * 70, word: WORDS[row * 3 + i] }
          );
        }, delay);
      });
      // 每排两侧的斜向齐射，铺满整片夜空
      later(() => launch({ x: w * 0.055, y: h * 0.44, kind: "palm", palette: WARM, count: 54, power: 0.9 }, { fly: 820, silent: true }), base + 210);
      later(() => launch({ x: w * 0.945, y: h * 0.38, kind: "ring", palette: MINT, count: 54, power: 0.9 }, { fly: 900, silent: true }), base + 320);
    }

    // 三、终章齐射：一排接一排，连成不断的爆炸
    const finale = 16300;
    for (let s = 0; s < 7; s += 1) {
      for (let j = 0; j < 5; j += 1) {
        later(() => {
          const x = w * (0.08 + Math.random() * 0.84);
          const y = h * (0.16 + Math.random() * 0.34);
          launch(
            {
              x, y,
              kind: KINDS[(s + j) % KINDS.length],
              palette: PALETTES[(s + j) % PALETTES.length],
              count: 62,
              power: 1.08,
            },
            { fly: 660 + Math.random() * 280, silent: true }
          );
        }, finale + s * 250 + j * 48);
      }
    }
    later(() => {
      setPhase("finale");
      flash = 0.9;
      if (!reduce) shake = Math.max(shake, 15);
      rainUntil = performance.now() + 20000;
      sound.play("finale");
      haptic([18, 40, 18, 40, 26]);
    }, finale + 1100);
    later(() => setPhase("done"), finale + 2300);

    /* 轻点夜空：也能自己放一朵 */
    const onHit = (event: PointerEvent) => {
      if (reduce) return;
      launch(
        {
          x: event.clientX,
          y: Math.max(60, event.clientY),
          kind: "peony",
          palette: GOLD,
          count: 66,
          power: 1,
        },
        { fly: 760 }
      );
      sound.play("spark");
    };
    hit.addEventListener("pointerdown", onHit);

    /**
     * 音频被浏览器自动播放策略挡住时，演出会先静默地放。
     * 用户第一次触碰页面后音频解锁，立刻从头重放一遍完整烟花，
     * 保证第一个大烟花和所有祝福爆炸都带声音。
     */
    const onUnlocked = () => {
      setAudioReady(true);
      if (runId === 0 && performance.now() - startedAt < 6000) {
        setHero(false);
        setWords([]);
        setPhase("opening");
        setRunId((n) => n + 1);
      }
    };
    window.addEventListener("sound-unlocked", onUnlocked);

    return () => {
      live = false;
      cancelAnimationFrame(raf);
      for (const id of timers) window.clearTimeout(id);
      window.removeEventListener("resize", resize);
      window.removeEventListener("sound-unlocked", onUnlocked);
      hit.removeEventListener("pointerdown", onHit);
      root.style.transform = "";
      flashEl.style.opacity = "0";
    };
  }, [runId]);

  const replay = () => {
    setHero(false);
    setWords([]);
    setPhase("opening");
    setRunId((n) => n + 1);
  };

  return (
    <motion.div
      className="celebration fw-stage"
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="零点新年烟花"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
    >
      <div className="fw-horizon" aria-hidden="true" />
      <canvas ref={canvasRef} className="celebration-canvas" aria-hidden="true" />
      <div ref={flashRef} className="fw-flash" aria-hidden="true" />
      <div ref={hitRef} className="celebration-hit" aria-hidden="true" />

      <div className="fw-word-layer" aria-hidden="true">
        <AnimatePresence>
          {words.map((item) => (
            <motion.div
              key={item.id}
              className="fw-word"
              style={{ left: `${item.x}%`, top: `${item.y}%`, x: "-50%", y: "-50%" }}
              initial={{ opacity: 0, scale: 0.55, filter: "blur(14px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 1.22, filter: "blur(9px)" }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            >
              <span className="fw-word-rule" />
              <span className="fw-word-text">{item.text}</span>
              <span className="fw-word-rule" />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {!hero && phase !== "done" && (
          <motion.div
            key="opening"
            className="fw-opening"
            initial={{ opacity: 0, letterSpacing: "0.7em" }}
            animate={{ opacity: 1, letterSpacing: "0.42em" }}
            exit={{ opacity: 0, scale: 1.4, filter: "blur(10px)" }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
          >
            <span>2027 · 00:00</span>
            <span>零点到了</span>
            {!audioReady && (
              <span className="fw-opening-tap">轻点一下 · 让烟花响起来</span>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="fw-hero-layer" aria-hidden="true">
        <AnimatePresence>
          {hero && (
            <motion.div
              key="hero"
              className="fw-hero"
              initial={{ opacity: 0, scale: 0.72, filter: "blur(22px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 1.16, filter: "blur(14px)" }}
              transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
            >
              <p className="fw-hero-kicker">2027 · 00:00 · 零点整</p>
              <p className="fw-hero-name">吕月欣</p>
              <h2 className="fw-hero-title">新年快乐</h2>
              <p className="fw-hero-sub">愿这一年的每一页，都亮着光</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <p className="celebration-hint fw-hint">
        {audioReady ? "轻点夜空 · 替新年再放一朵" : "轻点屏幕 · 让烟花响起来"}
      </p>

      <div className="celebration-content fw-content">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: phase === "done" ? 1 : 0, y: phase === "done" ? 0 : 20 }}
          transition={{ duration: 1.1, ease: [0.22, 0.9, 0.24, 1] }}
        >
          <p className="celebration-kicker">烟花落下来了 · 新的一年开始了</p>
          <p className="fw-ending">新年快乐，吕月欣。</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: phase === "done" ? 1 : 0, y: phase === "done" ? 0 : 14 }}
          transition={{ delay: 0.4, duration: 0.8 }}
          className="fw-actions"
          style={{ pointerEvents: phase === "done" ? "auto" : "none" }}
        >
          <button type="button" className="btn-gold" onClick={onClose}>
            嗯，新年快乐
          </button>
          <button type="button" className="fw-replay" onClick={replay}>
            再看一次烟花
          </button>
        </motion.div>
      </div>
    </motion.div>
  );
}
