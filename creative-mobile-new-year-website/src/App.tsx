import {
  useCallback,
  useEffect,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { AnimatePresence } from "framer-motion";
import FxLayer from "@/components/FxLayer";
import IntroCalendar from "@/components/IntroCalendar";
import MidnightCelebration from "@/components/MidnightCelebration";
import NightSky from "@/components/NightSky";
import SecretDoor from "@/components/SecretDoor";
import SoundToggle from "@/components/SoundToggle";
import { ScrollProgress, TopBar } from "@/components/TopChrome";
import FortuneSection from "@/components/sections/FortuneSection";
import Hero from "@/components/sections/Hero";
import LetterSection, { Closing } from "@/components/sections/LetterSection";
import Prologue from "@/components/sections/Prologue";
import WishSection from "@/components/sections/WishSection";
import { sound } from "@/lib/audio";
import { fxSparks } from "@/lib/fx";
import { TARGET_TS, TimeProvider } from "@/lib/time";

/** 让朱砂印有一点手工盖印的毛边（只定义一次，供愿签与信笺共用） */
function SealFilterDefs() {
  return (
    <svg
      width={0}
      height={0}
      aria-hidden="true"
      focusable="false"
      style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }}
    >
      <defs>
        <filter id="ink-rough" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.9"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="1.5"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}

function Experience() {
  const [showIntro, setShowIntro] = useState(true);
  const [revealed, setRevealed] = useState(false);
  const [celebration, setCelebration] = useState(false);

  /** 开场没撕开、或零点庆典打开时，页面不跟着滚 */
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;

    if (!revealed || celebration) {
      html.style.overflow = "hidden";
      body.style.overflow = "hidden";
    } else {
      html.style.overflow = "";
      body.style.overflow = "";
    }

    return () => {
      html.style.overflow = "";
      body.style.overflow = "";
    };
  }, [revealed, celebration]);

  /**
   * 零点烟花大秀：只要已经过了零点，不管过了多久，一进页面就放；
   * 还没到零点就守到那一刻再放。
   * 预览：地址后加 ?in=10 表示「10 秒后就是零点」，方便随时检查演出。
   */
  useEffect(() => {
    let cancelled = false;
    let timer = 0;

    const fire = () => {
      if (cancelled) return;
      const delay = TARGET_TS - Date.now();
      if (delay <= 0) {
        setCelebration(true);
        return;
      }
      // 轮询而非一次性长定时器：页面挂后台很久、系统改时间也不会错过零点
      timer = window.setTimeout(fire, Math.min(delay + 12, 60_000));
    };

    fire();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  const handleRevealed = useCallback(() => setRevealed(true), []);
  const handleExited = useCallback(() => setShowIntro(false), []);
  const handleCloseCelebration = useCallback(() => setCelebration(false), []);
  const handleReplay = useCallback(() => {
    window.scrollTo(0, 0);
    setRevealed(false);
    setShowIntro(true);
  }, []);

  /** 在夜色或纸面上轻点：撒一小把星屑（按钮、输入框等交互元素除外） */
  const handleMainClick = (event: ReactMouseEvent<HTMLElement>) => {
    if (!revealed) return;
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (
      target.closest(
        "button, a, input, textarea, select, label, [role='button'], [data-no-fx]"
      )
    ) {
      return;
    }
    fxSparks(event.clientX, event.clientY, 7);
  };

  const chromeVisible = revealed && !showIntro && !celebration;

  return (
    <div className="app-root">
      <SealFilterDefs />
      <div className="sky-base" aria-hidden="true" />
      <NightSky />
      <div className="grain" aria-hidden="true" />

      <TopBar visible={chromeVisible} />
      <ScrollProgress visible={chromeVisible} />
      {/* 声音强制常开；开场撕历时先不显示状态指示，避免小屏上压住倒计时 */}
      {!showIntro && <SoundToggle />}

      <main
        className={`main-stage${revealed ? "" : " is-hidden"}`}
        aria-hidden={!revealed}
        inert={!revealed}
        onClick={handleMainClick}
      >
        <Hero />
        <Prologue />
        <WishSection />
        <FortuneSection />
        <LetterSection />
        <Closing onReplay={handleReplay} />
      </main>

      {showIntro && (
        <IntroCalendar onRevealed={handleRevealed} onExited={handleExited} />
      )}

      <FxLayer />

      {/* 一枚极淡的小符号：看得见，但不明显；点进去是另一封信 */}
      <SecretDoor />

      <AnimatePresence>
        {celebration && (
          <MidnightCelebration key="midnight" onClose={handleCloseCelebration} />
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  /** 音效强制常开：进入页面就起音频环境，并在首次触碰时自动解锁 */
  useEffect(() => {
    sound.forceEnable();
  }, []);

  return (
    <TimeProvider>
      <Experience />
    </TimeProvider>
  );
}
