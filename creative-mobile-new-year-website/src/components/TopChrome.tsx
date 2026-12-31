import { motion, useScroll, useSpring } from "framer-motion";
import { NEW_YEAR, PREV_YEAR } from "@/lib/time";

export function TopBar({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <header className="top-bar" aria-hidden="true">
      <div className="top-bar-inner">
        <span>TO · 吕月欣</span>
        <span className="top-bar-years">
          {PREV_YEAR}
          <i />
          {NEW_YEAR}
        </span>
      </div>
    </header>
  );
}

export function ScrollProgress({ visible }: { visible: boolean }) {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 30,
    restDelta: 0.001,
  });

  if (!visible) return null;
  return <motion.div className="scroll-progress" style={{ scaleX }} aria-hidden="true" />;
}
