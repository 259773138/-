import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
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

/* ------------------------------------------------------------------ */
/*  零点隐藏彩蛋：长按夜空，星屑会聚成一个「欣」字，再散成一朵大花      */
/* ------------------------------------------------------------------ */
const GLYPH_TEXT = "欣";
const GLYPH_CENTER_Y = 0.33;
const LONG_PRESS_MS = 900;
const GLYPH_DELAY_MAX = 900;
const GLYPH_FLY_MS = 1400;
const GLYPH_FLY_RANDOM = 700;
const GLYPH_HOLD_MS = 3400;
const SECRET_HINT_DELAY = 9000;

type GlyphDot = {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  x: number;
  y: number;
  delay: number;
  dur: number;
  size: number;
  color: string;
  seed: number;
};

const glyphFont = (size: number) =>
  `400 ${Math.round(size)}px "Ma Shan Zheng","Kaiti SC","STKaiti","KaiTi","Noto Serif SC",serif`;

/** 把一个字拆成像素点，作为星屑汇聚的目标位置 */
function sampleGlyph(
  text: string,
  cx: number,
  cy: number,
  size: number,
  step: number
): Array<{ x: number; y: number }> {
  if (typeof document === "undefined") return [];
  const font = glyphFont(size);
  const off = document.createElement("canvas");
  const octx = off.getContext("2d");
  if (!octx) return [];

  const pad = Math.round(size * 0.16);
  octx.font = font;
  const metrics = octx.measureText(text);
  const width = Math.max(1, Math.ceil(metrics.width) + pad * 2);
  const height = Math.max(1, Math.ceil(size * 1.35));
  off.width = width;
  off.height = height;

  octx.font = font;
  octx.textAlign = "left";
  octx.textBaseline = "middle";
  octx.fillStyle = "#ffffff";
  octx.fillText(text, pad, height / 2);

  const data = octx.getImageData(0, 0, width, height).data;
  const points: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      if (data[(y * width + x) * 4 + 3] > 120) {
        points.push({ x: cx - width / 2 + x, y: cy - height / 2 + y });
      }
    }
  }
  return points;
}

/**
 * 零点整才会自己出现的祝庆层。
 * 不铺满爆炸烟花：细金线与星屑在夜空里慢慢绽开，轻点还能再放一朵。
 * 彩蛋：长按夜空约 1 秒，星屑会拼出一个「欣」字，并留下一支隐藏签。
 */
export default function MidnightCelebration({ onClose }: { onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRef = useRef<HTMLDivElement | null>(null);
  const glyphsRef = useRef<GlyphDot[]>([]);
  const modeRef = useRef<"auto" | "secret">("auto");
  const secretAtRef = useRef(0);
  const releasedRef = useRef(false);

  const [secret, setSecret] = useState(false);
  const [hintOn, setHintOn] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReduceMotion(reduce);

    sound.play("midnight");
    haptic([12, 70, 22]);

    const canvas = canvasRef.current;
    const hit = hitRef.current;
    if (!canvas || !hit) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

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

    const buildGlyphs = () => {
      const size = Math.min(w, h) * 0.44;
      const step = Math.max(3, Math.round(size / 78));
      const points = sampleGlyph(GLYPH_TEXT, w / 2, h * GLYPH_CENTER_Y, size, step);
      const radius = Math.max(w, h) * 0.6;
      glyphsRef.current = points.map((p) => {
        const angle = Math.random() * Math.PI * 2;
        return {
          sx: p.x + Math.cos(angle) * radius,
          sy: p.y + Math.sin(angle) * radius,
          tx: p.x,
          ty: p.y,
          x: p.x,
          y: p.y,
          delay: Math.random() * GLYPH_DELAY_MAX,
          dur: GLYPH_FLY_MS + Math.random() * GLYPH_FLY_RANDOM,
          size: 0.8 + Math.random() * 1.5,
          color: GOLD_COLORS[Math.floor(Math.random() * GOLD_COLORS.length)],
          seed: Math.random() * Math.PI * 2,
        };
      });
    };

    const startSecret = () => {
      if (modeRef.current === "secret") return;
      modeRef.current = "secret";
      releasedRef.current = false;
      secretAtRef.current = performance.now();
      buildGlyphs();
      // 书法字体若刚加载完，用真正的字形再采样一次（只在刚触发的瞬间）
      const fonts = document.fonts as FontFaceSet | undefined;
      void fonts
        ?.load(glyphFont(Math.min(w, h) * 0.44), GLYPH_TEXT)
        .then(() => {
          if (
            live &&
            modeRef.current === "secret" &&
            performance.now() - secretAtRef.current < 600
          ) {
            buildGlyphs();
          }
        })
        .catch(() => undefined);
      if (reduce) {
        // 减弱动效时没有 canvas 帧循环，用计时器收起静态版彩蛋
        timers.push(
          window.setTimeout(() => {
            if (live) {
              modeRef.current = "auto";
              setSecret(false);
            }
          }, 7200)
        );
      }
      setSecret(true);
      setHintOn(false);
      sound.play("secret");
      haptic([16, 60, 24]);
    };

    resize();
    window.addEventListener("resize", resize);

    /* 轻点放一朵；长按约 1 秒触发隐藏彩蛋（所以轻点放在抬起时判定） */
    let pressTimer = 0;
    let pressX = 0;
    let pressY = 0;
    let downAt = 0;
    let isDown = false;
    let fired = false;

    const cancelPress = () => {
      if (pressTimer) {
        window.clearTimeout(pressTimer);
        pressTimer = 0;
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (isDown) return;
      isDown = true;
      fired = false;
      pressX = event.clientX;
      pressY = event.clientY;
      downAt = performance.now();
      cancelPress();
      pressTimer = window.setTimeout(() => {
        if (isDown && !fired) {
          fired = true;
          startSecret();
        }
      }, LONG_PRESS_MS);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!isDown) return;
      if (
        Math.abs(event.clientX - pressX) > 12 ||
        Math.abs(event.clientY - pressY) > 12
      ) {
        cancelPress();
      }
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!isDown) return;
      const quick = performance.now() - downAt < 420;
      const moved =
        Math.abs(event.clientX - pressX) > 12 ||
        Math.abs(event.clientY - pressY) > 12;
      cancelPress();
      isDown = false;

      if (fired || moved || !quick) return;
      if (modeRef.current === "secret") return;
      if (reduce) return;
      burstAt(event.clientX, event.clientY, FW_PALETTE, 42, 0.95);
      sound.play("spark");
    };

    const onPointerCancel = () => {
      isDown = false;
      fired = false;
      cancelPress();
    };

    hit.addEventListener("pointerdown", onPointerDown);
    hit.addEventListener("pointermove", onPointerMove);
    hit.addEventListener("pointerup", onPointerUp);
    hit.addEventListener("pointercancel", onPointerCancel);

    /* 彩蛋提示：只在零点祝庆层停留一会儿后才悄悄出现 */
    const hintTimer = window.setTimeout(() => {
      if (live) setHintOn(true);
    }, SECRET_HINT_DELAY);

    /* 预览：?in=10&secret=1 直接看彩蛋（与 ?in=10 一样只是预览参数） */
    if (new URLSearchParams(window.location.search).get("secret") === "1") {
      timers.push(window.setTimeout(() => startSecret(), 240));
    }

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

        /* 隐藏彩蛋：星屑汇聚成「欣」字，停一会儿，再散开 */
        if (modeRef.current === "secret") {
          const elapsed = now - secretAtRef.current;
          const holdStart =
            GLYPH_DELAY_MAX + GLYPH_FLY_MS + GLYPH_FLY_RANDOM + GLYPH_HOLD_MS;

          if (elapsed > 420) {
            const k = Math.min(1, (elapsed - 420) / 900);
            const radius = Math.min(w, h) * 0.44 * 0.95;
            const grad = ctx.createRadialGradient(
              w / 2,
              h * GLYPH_CENTER_Y,
              0,
              w / 2,
              h * GLYPH_CENTER_Y,
              radius
            );
            grad.addColorStop(0, `rgba(245,185,90,${0.16 * k})`);
            grad.addColorStop(1, "rgba(245,185,90,0)");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);
          }

          for (const g of glyphsRef.current) {
            const local = elapsed - g.delay;
            if (local < 0) continue;
            const progress = Math.min(1, local / g.dur);
            const ease = 1 - Math.pow(1 - progress, 3);
            g.x = g.sx + (g.tx - g.sx) * ease;
            g.y = g.sy + (g.ty - g.sy) * ease;

            const tw = 0.5 + 0.5 * Math.sin(now / 260 + g.seed);
            ctx.globalAlpha = 0.35 + 0.65 * tw;
            ctx.fillStyle = g.color;
            ctx.beginPath();
            ctx.arc(
              g.x + Math.sin(now / 720 + g.seed) * 0.7,
              g.y + Math.cos(now / 660 + g.seed) * 0.7,
              g.size,
              0,
              Math.PI * 2
            );
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          if (!releasedRef.current && elapsed >= holdStart) {
            releasedRef.current = true;
            for (const g of glyphsRef.current) {
              const angle =
                Math.atan2(g.ty - h * GLYPH_CENTER_Y, g.tx - w / 2) +
                (Math.random() - 0.5) * 0.6;
              const speed = 70 + Math.random() * 130;
              if (particles.length < 900) {
                particles.push({
                  x: g.x,
                  y: g.y,
                  vx: Math.cos(angle) * speed,
                  vy: Math.sin(angle) * speed - 30,
                  life: 1.4 + Math.random() * 1.2,
                  maxLife: 2.6,
                  size: g.size,
                  color: g.color,
                  gravity: 46,
                  drag: 1.1,
                });
              }
            }
            glyphsRef.current = [];
            burstAt(w / 2, h * GLYPH_CENTER_Y, GOLD_COLORS, 80, 1.15);
            sound.play("lantern");
            modeRef.current = "auto";
            window.setTimeout(() => {
              if (live) setSecret(false);
            }, 600);
          }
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
            if (live && modeRef.current === "auto") {
              burstAt(w * item.x, h * item.y, item.palette, item.count, item.power);
            }
          }, item.t)
        );
      }
    }

    return () => {
      live = false;
      cancelAnimationFrame(raf);
      cancelPress();
      for (const id of timers) window.clearTimeout(id);
      window.clearTimeout(hintTimer);
      window.removeEventListener("resize", resize);
      hit.removeEventListener("pointerdown", onPointerDown);
      hit.removeEventListener("pointermove", onPointerMove);
      hit.removeEventListener("pointerup", onPointerUp);
      hit.removeEventListener("pointercancel", onPointerCancel);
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
      <p
        className={`celebration-hint-secret${hintOn && !secret ? " is-on" : ""}`}
        aria-hidden="true"
      >
        长按夜空 · 有句话想悄悄说
      </p>

      {secret && reduceMotion && (
        <div className="secret-glyph" aria-hidden="true">
          {GLYPH_TEXT}
        </div>
      )}

      <div className="celebration-content">
        <AnimatePresence>
          {secret && (
            <motion.div
              key="secret-card"
              className="secret-card"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.7, ease: "easeOut" }}
            >
              <p className="secret-kicker">隐藏签 · 第 2027 支</p>
              <p className="secret-line">宜 · 把「喜欢你」这件事，再坚持一年</p>
              <p className="secret-line dim">
                忌 · 把委屈只说给夜空听，夜空会替我心疼
              </p>
            </motion.div>
          )}
        </AnimatePresence>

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
