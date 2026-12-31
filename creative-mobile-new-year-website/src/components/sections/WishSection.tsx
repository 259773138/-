import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { motion, useReducedMotion } from "framer-motion";
import Reveal from "@/components/Reveal";
import { sound } from "@/lib/audio";
import { GOLD_COLORS, fxBurst, haptic } from "@/lib/fx";
import { NEW_YEAR, pad2, useTime } from "@/lib/time";

type Wish = {
  id: string;
  text: string;
  /** 灯最后停在夜空里的位置（百分比） */
  x: number;
  y: number;
  /** true = 月欣自己放的灯，会被保存在本机 */
  mine: boolean;
  landed: boolean;
};

const STORAGE_KEY = "lx-2027-wishes-v1";
/** 与 .sky-window 的 CSS 高度保持一致 */
const SKY_HEIGHT = 342;
const MAX_CHARS = 6;

const SEEDS: Wish[] = [
  { id: "seed-pingan", text: "平安", x: 24, y: 31, mine: false, landed: true },
  { id: "seed-songchi", text: "松弛", x: 71, y: 21, mine: false, landed: true },
  { id: "seed-jinxing", text: "尽兴", x: 82, y: 53, mine: false, landed: true },
];

function makeId(): string {
  return `w-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function clampNum(value: number, min: number, max: number): number {
  const n = Number.isFinite(value) ? value : min;
  return Math.min(max, Math.max(min, n));
}

function loadWishes(): Wish[] {
  try {
    if (typeof window === "undefined") return [];
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const out: Wish[] = [];
    for (const row of data) {
      if (!row || typeof row !== "object") continue;
      const record = row as Record<string, unknown>;
      const text = typeof record.text === "string" ? record.text.slice(0, MAX_CHARS) : "";
      if (!text) continue;
      out.push({
        id: typeof record.id === "string" ? record.id : makeId(),
        text,
        x: clampNum(Number(record.x), 14, 86),
        y: clampNum(Number(record.y), 17, 60),
        mine: true,
        landed: true,
      });
    }
    return out.slice(-12);
  } catch {
    return [];
  }
}

/** 小家的屋檐剪影，给许愿窗一个地平线 */
function Skyline() {
  return (
    <svg
      className="sky-silhouette"
      viewBox="0 0 340 46"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M0 46 V31 H15 V23 H29 V35 H46 V19 H54 V11 H62 V19 H72 V37 H90 V27 H112 V33 H130 V15 H140 V9 H146 V15 H158 V31 H176 V25 H194 V34 H216 V21 H234 V29 H252 V13 H260 V21 H278 V37 H296 V27 H314 V33 H330 V27 H340 V46 Z"
        fill="#04070f"
      />
    </svg>
  );
}

function LanternGlyph() {
  return (
    <span className="lantern" aria-hidden="true">
      <span className="lantern-body">
        <span className="lantern-inner" />
      </span>
    </span>
  );
}

/** 实时倒计时；单独拆出来，避免整章每秒重渲染 */
function CountdownBlock() {
  const time = useTime();

  return (
    <div className="count-row">
      {time.passed ? (
        <>
          <span className="count-label">零点已过 · {NEW_YEAR} 已经抵达</span>
          <div className="count-arrived">新年快乐，吕月欣。</div>
          <div className="count-note">灯还亮着，愿望继续生效。</div>
        </>
      ) : (
        <>
          <span className="count-label">距 {NEW_YEAR} 零点还有</span>
          <span className="count-cell">
            <span className="count-num tnum">{pad2(time.days)}</span>
            <span className="count-unit">天</span>
          </span>
          <span className="count-colon" aria-hidden="true">
            ·
          </span>
          <span className="count-cell">
            <span className="count-num tnum">{pad2(time.hours)}</span>
            <span className="count-unit">时</span>
          </span>
          <span className="count-colon" aria-hidden="true">
            :
          </span>
          <span className="count-cell">
            <span className="count-num tnum">{pad2(time.minutes)}</span>
            <span className="count-unit">分</span>
          </span>
          <span className="count-colon" aria-hidden="true">
            :
          </span>
          <span className="count-cell">
            <span key={time.seconds} className="count-num tnum tick">
              {pad2(time.seconds)}
            </span>
            <span className="count-unit">秒</span>
          </span>
          <span className="count-note">
            今晚的每一秒，都可以用来好好和 2026 说再见。
          </span>
        </>
      )}
    </div>
  );
}

/** 壹 · 守岁：倒计时 + 写一个词，放一盏愿灯升上夜空。 */
export default function WishSection() {
  const reduce = useReducedMotion() ?? false;

  const [mine, setMine] = useState<Wish[]>(() => loadWishes());
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const timersRef = useRef<number[]>([]);
  const skyRef = useRef<HTMLDivElement | null>(null);

  useEffect(
    () => () => {
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];
    },
    []
  );

  useEffect(() => {
    try {
      const rows = mine
        .filter((w) => w.landed)
        .map((w) => ({ id: w.id, text: w.text, x: w.x, y: w.y }));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
    } catch {
      /* 无痕模式 / 配额不足时忽略 */
    }
  }, [mine]);

  const skyStars = useMemo(() => {
    let seed = 20270101;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    return Array.from({ length: 46 }, () => ({
      left: rand() * 100,
      top: rand() * 72,
      size: 1 + rand() * 1.6,
      opacity: 0.18 + rand() * 0.45,
      delay: rand() * 4,
      dur: 3 + rand() * 3.6,
    }));
  }, []);

  const landWish = (id: string) => {
    setMine((prev) =>
      prev.map((w) => (w.id === id ? { ...w, landed: true } : w))
    );
    setOpenId(id);
    haptic(5);
    const tid = window.setTimeout(() => {
      setOpenId((current) => (current === id ? null : current));
    }, 3400);
    timersRef.current.push(tid);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.replace(/\s+/g, "").trim();

    if (!text) {
      setError("先写下一个词，再把它放上去。");
      return;
    }
    if (Array.from(text).length > MAX_CHARS) {
      setError(`一个词就好，${MAX_CHARS} 个字以内。`);
      return;
    }

    setError("");
    setOpenId(null);

    const taken = [...SEEDS, ...mine];
    let x = 18 + Math.random() * 64;
    let y = 18 + Math.random() * 38;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const nx = 16 + Math.random() * 68;
      const ny = 18 + Math.random() * 38;
      const tooClose = taken.some((w) => Math.hypot(w.x - nx, w.y - ny) < 16);
      if (!tooClose) {
        x = nx;
        y = ny;
        break;
      }
    }
    x = clampNum(x, 15, 85);
    y = clampNum(y, 18, 56);

    const wish: Wish = {
      id: makeId(),
      text,
      x,
      y,
      mine: true,
      landed: false,
    };

    setMine((prev) => [...prev, wish]);
    setDraft("");
    haptic(8);
    sound.play("lantern");

    const sky = skyRef.current;
    if (sky) {
      const rect = sky.getBoundingClientRect();
      fxBurst(rect.left + rect.width * 0.5, rect.bottom - 12, {
        count: 10,
        power: 2,
        gravity: -18,
        life: 1.3,
        size: 1,
        colors: GOLD_COLORS,
      });
    }
  };

  const handleLanternTap = (
    event: ReactMouseEvent<HTMLButtonElement>,
    wish: Wish
  ) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setOpenId((current) => (current === wish.id ? null : wish.id));
    fxBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, {
      count: 7,
      power: 1.8,
      gravity: 26,
      life: 1,
      size: 0.9,
      colors: GOLD_COLORS,
    });
    sound.play("spark");
  };

  const landedMine = mine.filter((w) => w.landed);
  const flying = mine.filter((w) => !w.landed);
  const landed = [...SEEDS, ...landedMine];

  return (
    <section className="chapter" id="chapter-wish" aria-label="守岁：放一盏愿灯">
      <div className="wish-glow" aria-hidden="true" />

      <div className="content-inner">
        <Reveal>
          <p className="eyebrow">
            <span>壹</span>
            <span>Stay Awake</span>
          </p>
          <h2 className="chapter-title">
            零点以前，
            <br />
            放一盏<em>愿灯</em>。
          </h2>
          <p className="chapter-lede">
            今夜不催你睡。把心放慢一点，写一个词，让灯带着它慢慢升上去。
          </p>
        </Reveal>

        <Reveal>
          <CountdownBlock />
        </Reveal>

        <Reveal>
          <div className="sky-window" ref={skyRef}>
            <div className="sky-window-label">WISHES IN THE SKY</div>

            {skyStars.map((star, index) => (
              <span
                key={index}
                className="sky-star"
                aria-hidden="true"
                style={{
                  left: `${star.left}%`,
                  top: `${star.top}%`,
                  width: star.size,
                  height: star.size,
                  opacity: star.opacity,
                  animationDelay: `${star.delay}s`,
                  animationDuration: `${star.dur}s`,
                  zIndex: 1,
                }}
              />
            ))}

            <div className="sky-haze" aria-hidden="true" />
            <Skyline />

            {landed.map((wish) => {
              const open = openId === wish.id;
              return (
                <button
                  key={wish.id}
                  type="button"
                  className="wish-hit"
                  style={{ left: `${wish.x}%`, top: `${wish.y}%` }}
                  aria-label={`愿望灯：${wish.text}${wish.mine ? "（月欣放的）" : ""}`}
                  aria-expanded={open}
                  onClick={(event) => handleLanternTap(event, wish)}
                >
                  <span className="wish-glowdot" aria-hidden="true" />
                  <LanternGlyph />
                  {open && (
                    <span
                      className={`wish-label${wish.mine ? " is-mine" : ""}`}
                      style={{ animation: "none" }}
                    >
                      {wish.text}
                    </span>
                  )}
                </button>
              );
            })}

            {flying.map((wish) => (
              <motion.div
                key={wish.id}
                className="wish-flying"
                style={{ left: `${wish.x}%`, top: `${wish.y}%` }}
                initial={{
                  y: SKY_HEIGHT * 1.08,
                  x: 0,
                  scale: 1,
                  opacity: 0,
                }}
                animate={{
                  y: [SKY_HEIGHT * 1.08, -14, 8, 0],
                  x: [0, -11, 8, 0],
                  scale: [1, 0.9, 0.46, 0.36],
                  opacity: [0, 1, 1, 1],
                }}
                transition={{
                  duration: reduce ? 0.05 : 4.4,
                  times: [0, 0.36, 0.76, 1],
                  ease: "easeOut",
                }}
                onAnimationComplete={() => landWish(wish.id)}
              >
                <LanternGlyph />
              </motion.div>
            ))}
          </div>
        </Reveal>

        <Reveal>
          <form className="wish-form" onSubmit={handleSubmit} noValidate>
            <label className="wish-form-label" htmlFor="wish-input">
              写一个明年最想守住的词
            </label>
            <div className="wish-form-row">
              <input
                id="wish-input"
                className="wish-input"
                type="text"
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (error) setError("");
                }}
                placeholder="自在、上岸、被爱……"
                maxLength={12}
                autoComplete="off"
                enterKeyHint="send"
                aria-invalid={error ? true : undefined}
                aria-describedby="wish-note"
              />
              <button type="submit" className="btn-gold">
                放上天
              </button>
            </div>
            <p
              id="wish-note"
              className={`wish-form-note${error ? " is-error" : ""}`}
              role={error ? "alert" : undefined}
            >
              {error || "轻点任意一盏灯，看看上面写了什么；你的灯会一直亮着。"}
            </p>
          </form>
        </Reveal>
      </div>
    </section>
  );
}
