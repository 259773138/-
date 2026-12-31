import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

/** 这场跨年要去往的年份 */
export const NEW_YEAR = 2027;
export const PREV_YEAR = NEW_YEAR - 1;

const DEFAULT_TARGET = new Date(2027, 0, 1, 0, 0, 0, 0).getTime();

/**
 * 正式目标是 2027-01-01 00:00（按访问者本地时区）。
 * 预览用：?in=10 表示“10 秒后就是零点”，方便检查零点祝庆动画。
 */
function resolveTarget(): number {
  if (typeof window === "undefined") return DEFAULT_TARGET;
  try {
    const raw = new URLSearchParams(window.location.search).get("in");
    if (raw !== null && raw !== "") {
      const seconds = Number(raw);
      if (Number.isFinite(seconds) && seconds > 0) {
        return Date.now() + Math.min(seconds, 86_400) * 1000;
      }
    }
  } catch {
    /* 忽略非法参数 */
  }
  return DEFAULT_TARGET;
}

export const TARGET_TS = resolveTarget();

/** 2027-01-01 本地零点的时间戳（用于零点计时器，预览参数不会改写它） */
export const REAL_TARGET_TS = DEFAULT_TARGET;

export type TimeValue = {
  now: number;
  diff: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  passed: boolean;
};

const TimeContext = createContext<TimeValue | null>(null);

export function pad2(value: number, minLength = 2): string {
  return String(Math.max(0, Math.floor(value))).padStart(minLength, "0");
}

export function TimeProvider({ children }: { children: ReactNode }) {
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    let timer = 0;
    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      const t = Date.now();
      setNow(t);
      const remain = TARGET_TS - t;
      const delay =
        remain <= 0 ? 1000 : Math.min(remain + 12, 1000 - (t % 1000) + 12);
      timer = window.setTimeout(tick, Math.max(60, delay));
    };

    const onVisible = () => {
      if (document.hidden) return;
      window.clearTimeout(timer);
      tick();
    };

    tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const value = useMemo<TimeValue>(() => {
    const diff = Math.max(0, TARGET_TS - now);
    const total = Math.floor(diff / 1000);
    return {
      now,
      diff,
      days: Math.floor(total / 86_400),
      hours: Math.floor((total % 86_400) / 3600),
      minutes: Math.floor((total % 3600) / 60),
      seconds: total % 60,
      passed: now >= TARGET_TS,
    };
  }, [now]);

  return <TimeContext.Provider value={value}>{children}</TimeContext.Provider>;
}

export function useTime(): TimeValue {
  const value = useContext(TimeContext);
  if (!value) {
    throw new Error("useTime 必须在 TimeProvider 内使用");
  }
  return value;
}
