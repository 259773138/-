/**
 * 金箔粒子：由 FxLayer 统一渲染（固定在最上层的透明画布）。
 * 任何组件只需 fxBurst(x, y, options) 即可在屏幕坐标处撒出一小把金粉。
 */
export type BurstOptions = {
  count?: number;
  /** 初速度倍率，默认 4 */
  power?: number;
  /** 重力，px/s²，默认 130（负值可让粒子向上飘） */
  gravity?: number;
  /** 空气阻力系数，默认 1.3 */
  drag?: number;
  /** 寿命倍率，秒，默认 1.1 */
  life?: number;
  /** 粒子大小倍率，默认 1.5 */
  size?: number;
  /** 颜色列表，默认金色系 */
  colors?: string[];
  /** 若给定 angle（弧度）或 spread，则呈扇形/定向喷射 */
  angle?: number;
  spread?: number;
};

export type FxDetail = {
  x: number;
  y: number;
  options?: BurstOptions;
};

export const FX_EVENT = "ny:fx";

export const GOLD_COLORS = ["#f5b95a", "#ffd79a", "#fff3d6", "#e9a23b", "#ffcf6b"];
export const WARM_MIX_COLORS = [
  "#f5b95a",
  "#ffd79a",
  "#fff3d6",
  "#e9a23b",
  "#f7f0e2",
  "#9ad6cf",
];
export const CONFETTI_COLORS = [
  "#f5b95a",
  "#ffd79a",
  "#fff3d6",
  "#f7f0e2",
  "#9ad6cf",
  "#d2452f",
];

export function fxBurst(x: number, y: number, options: BurstOptions = {}): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<FxDetail>(FX_EVENT, { detail: { x, y, options } })
  );
}

/** 轻点夜空时的小星屑 */
export function fxSparks(x: number, y: number, count = 7): void {
  fxBurst(x, y, {
    count,
    power: 1.8,
    gravity: 100,
    life: 0.85,
    size: 0.9,
    colors: GOLD_COLORS,
  });
}

/** 以某个元素为发射点 */
export function burstFromElement(
  el: Element | null,
  options: BurstOptions = {},
  offsetY = 0.5
): void {
  if (!el) return;
  const r = el.getBoundingClientRect();
  fxBurst(r.left + r.width / 2, r.top + r.height * offsetY, options);
}

/** 触觉反馈：不支持的设备自动忽略 */
export function haptic(pattern: number | number[]): void {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(pattern);
    }
  } catch {
    /* 忽略 */
  }
}
