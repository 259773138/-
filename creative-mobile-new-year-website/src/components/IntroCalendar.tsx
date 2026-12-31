import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useReducedMotion } from "framer-motion";
import { sound } from "@/lib/audio";
import {
  GOLD_COLORS,
  WARM_MIX_COLORS,
  burstFromElement,
  fxBurst,
  haptic,
} from "@/lib/fx";
import { NEW_YEAR, PREV_YEAR, pad2, useTime } from "@/lib/time";

type Stage = "idle" | "flying" | "revealing" | "leaving";

/** 向下拉多少像素算“撕开” */
const TEAR = 132;
const MAX_PULL = 250;

type IntroCalendarProps = {
  /** 纸页已撕开、开始露出新一页时调用（此时上层 App 解锁滚动、淡入正文） */
  onRevealed: () => void;
  /** 开场遮罩完全退场后调用（此时卸载遮罩） */
  onExited: () => void;
};

function IntroCount() {
  const time = useTime();
  return (
    <div className="intro-count">
      {time.passed ? (
        <span className="intro-count-arrived">{NEW_YEAR} 已经来了</span>
      ) : (
        <>
          <span className="intro-count-label">距 {NEW_YEAR} 还有</span>
          <span>
            <span className="intro-count-num tnum">{pad2(time.days)}</span>
            <span className="intro-count-unit">天</span>
          </span>
          <span>
            <span className="intro-count-num tnum">{pad2(time.hours)}</span>
            <span className="intro-count-unit">时</span>
          </span>
          <span>
            <span className="intro-count-num tnum">{pad2(time.minutes)}</span>
            <span className="intro-count-unit">分</span>
          </span>
          <span>
            <span className="intro-count-num tnum">{pad2(time.seconds)}</span>
            <span className="intro-count-unit">秒</span>
          </span>
        </>
      )}
    </div>
  );
}

export default function IntroCalendar({
  onRevealed,
  onExited,
}: IntroCalendarProps) {
  const reduce = useReducedMotion() ?? false;

  const [stage, setStage] = useState<Stage>("idle");
  const [pull, setPull] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [autoPending, setAutoPending] = useState(false);

  const pullRef = useRef(0);
  const dragRef = useRef<{ id: number; startY: number } | null>(null);
  const lockRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const sparkMarkRef = useRef(0);
  const pageRef = useRef<HTMLDivElement | null>(null);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(
    () => () => {
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];
    },
    []
  );

  /** 纸页离手，开始正式“撕开” */
  const finish = useCallback(() => {
    if (lockRef.current) return;
    lockRef.current = true;
    dragRef.current = null;
    pullRef.current = TEAR;
    setDragging(false);
    setNudge(false);
    setAutoPending(false);
    setStage("flying");

    haptic(12);
    sound.play("tear");
    burstFromElement(
      pageRef.current,
      {
        count: 36,
        power: 6.2,
        gravity: 140,
        life: 1.6,
        size: 1.5,
        colors: WARM_MIX_COLORS,
      },
      0.72
    );

    later(() => setStage("revealing"), reduce ? 120 : 600);
    later(
      () => {
        fxBurst(window.innerWidth / 2, window.innerHeight * 0.44, {
          count: 30,
          power: 3.4,
          gravity: 36,
          life: 1.8,
          size: 1.4,
          colors: GOLD_COLORS,
        });
        sound.play("bell");
      },
      reduce ? 200 : 760
    );
    later(
      () => {
        setStage("leaving");
        onRevealed();
      },
      reduce ? 520 : 1480
    );
    later(() => onExited(), reduce ? 900 : 2380);
  }, [later, onExited, onRevealed, reduce]);

  /** 不拖动时，点一下也能直接撕开（也给键盘用户用） */
  const autoTear = useCallback(() => {
    if (stage !== "idle" || lockRef.current || autoPending) return;
    setNudge(false);
    setAutoPending(true);
    pullRef.current = TEAR;
    setPull(TEAR);
    haptic(6);
    later(
      () => {
        setAutoPending(false);
        finish();
      },
      reduce ? 60 : 330
    );
  }, [autoPending, finish, later, reduce, stage]);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (stage !== "idle" || lockRef.current || autoPending) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragRef.current = { id: e.pointerId, startY: e.clientY };
    sparkMarkRef.current = 0;
    setNudge(false);
    setDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* 忽略 */
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== e.pointerId) return;
    const dy = Math.max(0, e.clientY - drag.startY);
    // 过了阈值后再拉会有阻尼，像真的在撕厚纸
    const resisted = dy <= TEAR ? dy : TEAR + (dy - TEAR) * 0.38;
    const clamped = Math.min(MAX_PULL, resisted);
    pullRef.current = clamped;
    setPull(clamped);

    if (clamped - sparkMarkRef.current > 30) {
      sparkMarkRef.current += 30;
      fxBurst(e.clientX, e.clientY, {
        count: 3,
        power: 1.7,
        gravity: 120,
        life: 0.7,
        size: 0.9,
        colors: GOLD_COLORS,
      });
    }
  };

  const release = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== e.pointerId) return;
    dragRef.current = null;
    setDragging(false);

    if (pullRef.current >= TEAR) {
      finish();
      return;
    }

    pullRef.current = 0;
    setPull(0);
    if (e.type !== "pointercancel") {
      setNudge(true);
      haptic(4);
      later(() => setNudge(false), 1200);
    }
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      autoTear();
    }
  };

  const active = stage !== "idle";
  const leaving = stage === "leaving";
  const p = Math.min(1, pull / TEAR);

  const rootStyle: CSSProperties = {
    opacity: leaving ? 0 : 1,
    transform: leaving ? "scale(1.045)" : "none",
    pointerEvents: leaving ? "none" : "auto",
    transition: leaving
      ? "opacity 880ms ease, transform 1150ms cubic-bezier(0.2, 0.75, 0.2, 1)"
      : undefined,
  };

  const oldStyle: CSSProperties = {
    transform: active
      ? `translate3d(0, ${reduce ? "-8vh" : "-118vh"}, 0) rotate(${reduce ? 0 : 11}deg) scale(${reduce ? 1 : 0.94})`
      : `translate3d(0, ${pull}px, 0) rotate(${dragging ? pull * 0.03 : 0}deg)`,
    opacity: active ? 0 : 1,
    transition: dragging
      ? "none"
      : active
        ? reduce
          ? "opacity 220ms ease"
          : "transform 1080ms cubic-bezier(0.34, 0.06, 0.2, 1), opacity 760ms ease-out 260ms"
        : "transform 560ms cubic-bezier(0.2, 1.3, 0.4, 1), opacity 300ms linear",
  };

  const underStyle: CSSProperties = {
    opacity: active ? 1 : p,
    transform: `scale(${active ? 1 : 0.94 + p * 0.06})`,
    transition: dragging
      ? "none"
      : active
        ? "opacity 760ms ease 100ms, transform 900ms cubic-bezier(0.22, 0.9, 0.24, 1) 100ms"
        : "opacity 280ms linear, transform 280ms linear",
  };

  const bloomStyle: CSSProperties = {
    opacity: active ? 0.95 : 0.05 + p * 0.75,
    transform: `scale(${active ? 1.15 : 0.55 + p * 0.45})`,
    transition: dragging
      ? "none"
      : active
        ? "opacity 900ms ease, transform 1300ms cubic-bezier(0.2, 0.8, 0.2, 1)"
        : "opacity 280ms linear, transform 280ms linear",
  };

  const flashStyle: CSSProperties = { opacity: active ? 0.55 : p * 0.3 };

  const hintText = nudge ? "再往下一点，就撕开了" : "按住纸页 · 向下撕开";

  return (
    <div
      className="intro"
      style={rootStyle}
      role="dialog"
      aria-modal="true"
      aria-label={`撕下 ${PREV_YEAR} 年的最后一页，翻开 ${NEW_YEAR}`}
    >
      <div className="intro-flash" style={flashStyle} aria-hidden="true" />

      <div className="intro-inner">
        <div className="intro-top">
          <span>
            守岁 · {PREV_YEAR} <span aria-hidden="true">→</span> {NEW_YEAR}
          </span>
        </div>

        <IntroCount />

        <div className="cal-stage">
          <div className="intro-bloom" style={bloomStyle} aria-hidden="true" />

          <div className="cal-stack">
            {/* 底下藏着的新一页：随着撕开逐渐变亮、放大 */}
            <div
              className="paper cal-card cal-under"
              style={underStyle}
              aria-hidden="true"
            >
              <div className="cal-under-meta">
                <span>{NEW_YEAR}</span>
                <span>一月 · 元旦</span>
                <span>NO. 01</span>
              </div>
              <div className="cal-under-mid">
                <div className="cal-under-day tnum">01</div>
                <div className="cal-under-rule" />
                <div className="cal-under-new">新的一页</div>
              </div>
              <div className="cal-under-foot">
                <div>
                  <span className="yi">宜</span>重新出发
                </div>
                <div>
                  <span className="ji">忌</span>辜负今天
                </div>
              </div>
            </div>

            {/* 可以撕下来的旧年最后一页 */}
            <div
              ref={pageRef}
              className="paper cal-card cal-old"
              style={oldStyle}
              role="button"
              tabIndex={stage === "idle" ? 0 : -1}
              aria-label="按住日历纸页向下拖动，撕下 2026 年的最后一页"
              aria-disabled={stage !== "idle"}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={release}
              onPointerCancel={release}
              onLostPointerCapture={release}
              onKeyDown={onKeyDown}
            >
              <span className="cal-hole" style={{ left: "calc(50% - 45px)" }} />
              <span className="cal-hole" style={{ left: "calc(50% + 45px)" }} />

              <div className="cal-meta">
                <span>{PREV_YEAR}</span>
                <span className="cal-meta-cn">丙午年 · 岁末</span>
                <span>DEC</span>
              </div>

              <div className="cal-watermark" aria-hidden="true">
                <span className="cal-wm-big tnum">365</span>
                <span className="cal-wm-cn">第 365 页 · 最后一页</span>
              </div>

              <div className="cal-date-row">
                <div className="cal-day tnum">31</div>
                <div className="cal-date-side">
                  <div className="cal-month">十二月</div>
                  <div className="cal-weekday">THU · 星期四</div>
                </div>
              </div>

              <div className="cal-rules">
                <div>
                  <b>宜</b>好好告别
                </div>
                <div>
                  <b className="ji">忌</b>回头看太久
                </div>
              </div>

              <div className="cal-greeting">吕月欣，见字如面。</div>

              <div className="cal-perf">
                <span>此处 · 撕开</span>
                <span>PERFORATION</span>
              </div>
            </div>

            {/* 装订环：固定在纸本上，页面飞走后淡出 */}
            <div
              className="cal-rings"
              style={{ opacity: stage === "idle" ? 1 : 0 }}
              aria-hidden="true"
            >
              <span className="cal-ring" />
              <span className="cal-ring" />
            </div>
          </div>
        </div>

        <div className="intro-hint">
          <div className={`intro-hint-main${nudge ? " is-nudge" : ""}`}>
            {stage === "idle" ? (
              <>
                {!nudge && (
                  <span className="intro-arrow" aria-hidden="true">
                    <svg width="13" height="16" viewBox="0 0 13 16" fill="none">
                      <path
                        d="M6.5 1v12.2M2 9.4l4.5 4.5L11 9.4"
                        stroke="currentColor"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                )}
                <span>{hintText}</span>
              </>
            ) : (
              <span>
                正在翻开新的一页 <span aria-hidden="true">·</span> 稍等
              </span>
            )}
          </div>

          {stage === "idle" ? (
            <button
              type="button"
              className="intro-alt"
              onClick={autoTear}
              disabled={autoPending}
            >
              或者，轻点这里直接撕开
            </button>
          ) : (
            <div
              className="intro-alt"
              aria-hidden="true"
              style={{ visibility: "hidden" }}
            >
              占位
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
