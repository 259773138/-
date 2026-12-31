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
import SoundToggle from "@/components/SoundToggle";
import { ScrollProgress, TopBar } from "@/components/TopChrome";
import FortuneSection from "@/components/sections/FortuneSection";
import Hero from "@/components/sections/Hero";
import LetterSection, { Closing } from "@/components/sections/LetterSection";
import Prologue from "@/components/sections/Prologue";
import WishSection from "@/components/sections/WishSection";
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
   * 如果她刚好在零点还开着这一页，就让夜空替她放一朵。
   * 预览：在地址后加 ?in=10（10 秒后当作零点）即可看到零点祝庆层。
   */
  useEffect(() => {
    let cancelled = false;
    let timer = 0;

    const fire = () => {
      if (cancelled) return;
      const late = Date.now() - TARGET_TS;
      if (late >= 0 && late < 5 * 60 * 1000) {
        setCelebration(true);
        return;
      }
      if (late < 0) {
        timer = window.setTimeout(fire, Math.max(100, TARGET_TS - Date.now()));
      }
    };

    const delay = TARGET_TS - Date.now();
    if (delay > 0 && delay < 24 * 24 * 60 * 60 * 1000) {
      timer = window.setTimeout(fire, delay);
    }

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
      {/* 开场撕历时先不显示声音开关，避免小屏上压住倒计时；进入正文后再出现 */}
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

      <AnimatePresence>
        {celebration && (
          <MidnightCelebration key="midnight" onClose={handleCloseCelebration} />
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <TimeProvider>
      <Experience />
    </TimeProvider>
  );
}
