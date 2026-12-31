import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Reveal from "@/components/Reveal";
import { sound } from "@/lib/audio";
import { WARM_MIX_COLORS, fxBurst, haptic } from "@/lib/fx";

const STAMP_KEY = "lx-2027-stamped-v1";

function readStamped(): boolean {
  try {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(STAMP_KEY) === "1";
  } catch {
    return false;
  }
}

/** 叁 · 信：把祝福写在纸上，盖一枚“欣”字章，再递出一张不限期入场券。 */
export default function LetterSection() {
  const [stamped, setStamped] = useState<boolean>(() => readStamped());
  const [burstKey, setBurstKey] = useState(0);
  const letterRef = useRef<HTMLDivElement | null>(null);
  const sealBtnRef = useRef<HTMLButtonElement | null>(null);
  const timeoutsRef = useRef<number[]>([]);

  useEffect(
    () => () => {
      for (const id of timeoutsRef.current) window.clearTimeout(id);
      timeoutsRef.current = [];
    },
    []
  );

  const handleStamp = () => {
    if (stamped) return;

    setStamped(true);
    setBurstKey((k) => k + 1);
    try {
      window.localStorage.setItem(STAMP_KEY, "1");
    } catch {
      /* 忽略 */
    }

    sound.play("stamp");
    haptic([10, 30, 16]);

    const letter = letterRef.current;
    if (letter) {
      // 重新触发一次盖章的轻微下压感
      letter.classList.remove("is-thumped");
      void letter.offsetWidth;
      letter.classList.add("is-thumped");
      const t1 = window.setTimeout(() => letter.classList.remove("is-thumped"), 560);
      timeoutsRef.current.push(t1);
    }

    const btn = sealBtnRef.current;
    if (btn) {
      const rect = btn.getBoundingClientRect();
      const t2 = window.setTimeout(() => {
        fxBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, {
          count: 28,
          power: 3.6,
          gravity: 120,
          life: 1.5,
          size: 1.3,
          colors: WARM_MIX_COLORS,
        });
      }, 240);
      timeoutsRef.current.push(t2);
    }
  };

  return (
    <section className="chapter" id="chapter-letter" aria-label="写给吕月欣的信">
      <div className="letter-glow" aria-hidden="true" />

      <div className="content-inner">
        <Reveal>
          <p className="eyebrow">
            <span>叁</span>
            <span>Letter for Yuexin</span>
          </p>
          <h2 className="chapter-title">
            把祝福，
            <br />
            交到你<em>手里</em>。
          </h2>
          <p className="chapter-lede">
            纸短情长，落笔为安。读完的时候，记得给自己盖个章。
          </p>
        </Reveal>

        <Reveal>
          <div ref={letterRef} className="paper letter">
            <span className="letter-tape" aria-hidden="true" />

            <div className="letter-top">
              <span>TO · 吕月欣</span>
              <span>2026.12.31 · 夜</span>
            </div>

            <h3 className="letter-salute">月欣：</h3>

            <div className="letter-body">
              <p className="letter-hi">见字如面。</p>
              <p>
                新的一年，祝你
                <br />
                天天开心，万事如意，蒸蒸日上。
              </p>
              <p>
                所求皆如愿，所行皆坦途；
                <br />
                好吃好睡，平安顺遂。
              </p>
              <p className="letter-wish">
                新年快乐，<b>吕月欣</b>。
              </p>
            </div>

            <div className="letter-sign">
              <div>
                <div className="letter-sign-when">写在 2026 年的最后一夜</div>
                <div className="letter-sign-name">一个盼你尽兴的朋友</div>
              </div>

              <div className="stamp-slot">
                <button
                  ref={sealBtnRef}
                  type="button"
                  className="stamp-btn"
                  onClick={handleStamp}
                  disabled={stamped}
                  aria-label={
                    stamped
                      ? "已盖章：欣"
                      : "在这里盖章，收下这份新年祝福"
                  }
                  aria-pressed={stamped}
                >
                  {stamped ? (
                    <motion.span
                      key={`seal-${burstKey}`}
                      className="seal"
                      aria-hidden="true"
                      initial={{ scale: 2.8, opacity: 0, rotate: -26 }}
                      animate={{
                        scale: [2.8, 0.9, 1.04, 1],
                        opacity: 1,
                        rotate: [-26, -10, -6, -8],
                      }}
                      transition={{
                        duration: 0.62,
                        times: [0, 0.62, 0.82, 1],
                        ease: "easeOut",
                      }}
                      style={{ display: "grid" }}
                    >
                      <span className="seal-ink">欣</span>
                    </motion.span>
                  ) : (
                    <span className="stamp-placeholder" aria-hidden="true">
                      盖章
                    </span>
                  )}
                </button>
              </div>
            </div>

            <p className="letter-stamp-note">
              {stamped ? (
                "已盖章 · 自 2027 年 1 月 1 日起生效"
              ) : (
                <>
                  轻点右边的<b>虚线圆圈</b>，把这份祝福盖上。
                </>
              )}
            </p>
          </div>
        </Reveal>

        <AnimatePresence initial={false}>
          {stamped && (
            <motion.div
              key="ticket"
              className="ticket-wrap"
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.8,
                ease: [0.22, 0.9, 0.24, 1],
                delay: 0.28,
              }}
            >
              <p className="ticket-caption">下一站，2027 · 请收好你的入场券</p>

              <div className="ticket" role="group" aria-label="2027 入场券">
                <div className="ticket-main">
                  <div className="ticket-kicker">
                    <span>2027 次 · 跨年列车</span>
                    <span>BOARDING PASS</span>
                  </div>
                  <div className="ticket-name">吕月欣</div>
                  <div className="ticket-grid">
                    <div>
                      <span>日期</span>
                      <b>2027.01.01</b>
                    </div>
                    <div>
                      <span>开行</span>
                      <b>00:00</b>
                    </div>
                    <div>
                      <span>座位</span>
                      <b>A · 01</b>
                    </div>
                    <div>
                      <span>目的地</span>
                      <b className="accent">尽兴</b>
                    </div>
                  </div>
                  <div className="ticket-code" aria-hidden="true" />
                </div>
                <div className="ticket-stub">
                  <div className="ticket-stub-text">随时有效</div>
                </div>
              </div>

              <p className="ticket-note">
                凭此券，可随时兑换一顿火锅、一次散步，
                <br />
                或一场说走就走的见面。
                <br />
                <b>不限期 · 不记名 · 只认月欣</b>
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

/** 页脚：重播入口，也是整封信的落款。 */
export function Closing({ onReplay }: { onReplay: () => void }) {
  return (
    <footer className="closing">
      <div className="closing-inner">
        <div className="closing-rule" aria-hidden="true" />
        <p className="closing-line">
          最后一页不是结束，
          <br />
          是下一页的开始。
        </p>
        <p className="closing-year">
          2027，请多指教<span>。</span>
        </p>
        <div className="closing-actions">
          <button type="button" className="btn-ghost" onClick={onReplay}>
            再撕一页 · 重新守岁
          </button>
        </div>
        <p className="closing-sign">
          MADE FOR 吕月欣
          <br />
          2026 → 2027 · 最后一页
        </p>
      </div>
    </footer>
  );
}
