import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Reveal from "@/components/Reveal";
import { sound } from "@/lib/audio";
import { GOLD_COLORS, burstFromElement, haptic } from "@/lib/fx";

type Fortune = {
  id: string;
  rank: string;
  title: string;
  line1: string;
  line2: string;
  yi: string;
  ji: string;
};

const FORTUNES: Fortune[] = [
  {
    id: "ziyou",
    rank: "上上签",
    title: "自在如风",
    line1: "愿你心有旷野，来去由心",
    line2: "所行之处，皆有回响",
    yi: "出发，去见想见的人",
    ji: "内耗，和反复回头",
  },
  {
    id: "manman",
    rank: "上上签",
    title: "慢慢亦灿灿",
    line1: "不必赶路，你自有花期",
    line2: "山高水长，慢慢走",
    yi: "好好吃饭，早点睡",
    ji: "拿别人的尺子量自己",
  },
  {
    id: "huakai",
    rank: "上签",
    title: "有花开在来路",
    line1: "去年流过的汗与泪",
    line2: "都会成为今年的光",
    yi: "见朋友，拍好看的照片",
    ji: "把心事憋到过夜",
  },
  {
    id: "huiyin",
    rank: "上上签",
    title: "事事有回音",
    line1: "你认真许下的愿望",
    line2: "正在翻山越岭的路上",
    yi: "大胆许愿，认真生活",
    ji: "还没开始就说算了",
  },
  {
    id: "qingying",
    rank: "上签",
    title: "轻盈且坚定",
    line1: "拿得起烟火日常",
    line2: "也放得下无关的人事",
    yi: "断舍离，去吹吹风",
    ji: "内卷、比较和怀疑自己",
  },
  {
    id: "haori",
    rank: "上上签",
    title: "日日是好日",
    line1: "没有大事发生的一年",
    line2: "也是被偏爱的一年",
    yi: "记录日常的小确幸",
    ji: "等一个完美的开始",
  },
];

const STORAGE_KEY = "lx-2027-fortune-v1";
type Saved = { id: string; accepted: boolean };

function loadSaved(): Saved | null {
  try {
    if (typeof window === "undefined") return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const record = parsed as Record<string, unknown>;
    const id = typeof record.id === "string" ? record.id : "";
    if (!FORTUNES.some((f) => f.id === id)) return null;
    return { id, accepted: Boolean(record.accepted) };
  } catch {
    return null;
  }
}

function persist(value: Saved): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    /* 无痕模式 / 配额不足时忽略 */
  }
}

/** 贰 · 抽签：摇一摇，抽一支属于 2027 的签。 */
export default function FortuneSection() {
  const [saved] = useState<Saved | null>(() => loadSaved());
  const initialFortune = saved
    ? FORTUNES.find((f) => f.id === saved.id) ?? null
    : null;

  const [fortune, setFortune] = useState<Fortune | null>(initialFortune);
  const [accepted, setAccepted] = useState<boolean>(
    saved ? saved.accepted : false
  );
  const [phase, setPhase] = useState<"idle" | "shaking" | "card">(
    initialFortune ? "card" : "idle"
  );

  const timerRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const lastIdRef = useRef<string | null>(
    initialFortune ? initialFortune.id : null
  );
  const tubeRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    []
  );

  const pickFortune = (): Fortune => {
    const pool = FORTUNES.filter((f) => f.id !== lastIdRef.current);
    const list = pool.length > 0 ? pool : FORTUNES;
    return list[Math.floor(Math.random() * list.length)];
  };

  const startDraw = () => {
    if (busyRef.current) return;
    busyRef.current = true;

    setAccepted(false);
    setPhase("shaking");
    sound.play("shake");
    haptic([6, 36, 8]);

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      const next = pickFortune();
      lastIdRef.current = next.id;

      burstFromElement(
        tubeRef.current,
        {
          count: 16,
          power: 3.2,
          gravity: 90,
          life: 1.2,
          size: 1.1,
          colors: GOLD_COLORS,
        },
        0.2
      );

      setFortune(next);
      setPhase("card");
      persist({ id: next.id, accepted: false });
      busyRef.current = false;
      sound.play("bell");
      haptic(6);
    }, 980);
  };

  const acceptFortune = () => {
    if (!fortune || accepted) return;
    setAccepted(true);
    persist({ id: fortune.id, accepted: true });
    sound.play("accept");
    haptic(12);
    burstFromElement(
      cardRef.current,
      {
        count: 22,
        power: 3.2,
        gravity: 70,
        life: 1.5,
        size: 1.2,
        colors: GOLD_COLORS,
      },
      0.46
    );
  };

  return (
    <section className="chapter" id="chapter-fortune" aria-label="抽一支新年签">
      <div className="fortune-glow" aria-hidden="true" />

      <div className="content-inner">
        <Reveal>
          <p className="eyebrow">
            <span>贰</span>
            <span>Fortune</span>
          </p>
          <h2 className="chapter-title">
            新年的第一支签，
            <br />
            <em>我先替你摇了</em>。
          </h2>
          <p className="chapter-lede">
            心里默念一件想知道的事，然后摇一摇。好不好，都只是一个开始。
          </p>
        </Reveal>

        <Reveal>
          <div className="fortune-stage">
            <AnimatePresence initial={false}>
              {phase !== "card" && (
                <motion.div
                  key="tube"
                  className="fortune-stage-inner"
                  initial={{ opacity: 0, y: 18, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 28, scale: 0.9 }}
                  transition={{ duration: 0.32, ease: [0.22, 0.9, 0.24, 1] }}
                >
                  <div
                    ref={tubeRef}
                    className={`tube-wrap${phase === "shaking" ? " is-shaking" : ""}`}
                  >
                    <div className="tube-sticks" aria-hidden="true">
                      <span className="tube-stick" />
                      <span className="tube-stick" />
                      <span className="tube-stick" />
                      <span className="tube-stick" />
                      <span className="tube-stick" />
                    </div>
                    <div className="tube-body">
                      <div className="tube-rim" />
                      <div className="tube-label">签</div>
                    </div>
                    <span className="tube-shadow" aria-hidden="true" />
                  </div>
                </motion.div>
              )}

              {phase === "card" && fortune && (
                <motion.div
                  key="card"
                  className="fortune-stage-inner"
                  initial={{ opacity: 0, y: -44, rotate: -4, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, rotate: -1.2, scale: 1 }}
                  exit={{ opacity: 0, y: -22, scale: 0.95 }}
                  transition={{ type: "spring", stiffness: 190, damping: 22, mass: 0.9 }}
                >
                  <div
                    ref={cardRef}
                    className="fortune-card"
                    role="group"
                    aria-label={`新年签：${fortune.rank}，${fortune.title}`}
                  >
                    <span className="fortune-fold" aria-hidden="true" />

                    <div className="fortune-vwrap">
                      <div className="vcol vcol-rank">{fortune.rank}</div>
                      <div className="vcol vcol-title">{fortune.title}</div>
                      <div className="vcol vcol-bless">
                        {fortune.line1}
                        <br />
                        {fortune.line2}
                      </div>
                      <div className="vcol vcol-small">
                        <b>宜</b>
                        　{fortune.yi}
                      </div>
                      <div className="vcol vcol-small">
                        <b>忌</b>
                        　{fortune.ji}
                      </div>
                    </div>

                    <div className="fortune-seal" aria-hidden="true">
                      <span className="seal seal--small">
                        <span className="seal-ink">欣</span>
                      </span>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {phase !== "card" && (
              <p className="fortune-hint" aria-hidden="true">
                {phase === "shaking"
                  ? "签筒正在响……"
                  : "心里默念一件事，再摇一摇"}
              </p>
            )}
          </div>

          <div className="fortune-actions mt-1.5">
            {phase === "idle" && (
              <button type="button" className="btn-gold" onClick={startDraw}>
                摇一摇，抽支签
              </button>
            )}
            {phase === "shaking" && (
              <button type="button" className="btn-gold" disabled>
                签筒正在响…
              </button>
            )}
            {phase === "card" && fortune && (
              <>
                <button
                  type="button"
                  className="btn-gold"
                  onClick={acceptFortune}
                  disabled={accepted}
                >
                  {accepted ? "已收好 · 岁岁可用" : "收下这支签"}
                </button>
                <button type="button" className="btn-ghost" onClick={startDraw}>
                  再摇一支
                </button>
              </>
            )}
          </div>

          {phase === "card" && accepted && (
            <p className="wish-form-note" style={{ textAlign: "center", marginTop: 12 }}>
              已放进你的新年签。下次打开，它还在这里。
            </p>
          )}
        </Reveal>
      </div>
    </section>
  );
}
