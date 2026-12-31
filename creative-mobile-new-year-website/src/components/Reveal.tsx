import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

type RevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
};

/** 滚动进入视口时：轻轻上浮、从模糊变清晰，只播一次。 */
export default function Reveal({
  children,
  className,
  delay = 0,
  y = 26,
}: RevealProps) {
  const reduce = useReducedMotion() ?? false;

  return (
    <motion.div
      className={className}
      initial={
        reduce
          ? { opacity: 0 }
          : { opacity: 0, y, filter: "blur(8px)" }
      }
      whileInView={
        reduce
          ? { opacity: 1 }
          : { opacity: 1, y: 0, filter: "blur(0px)" }
      }
      viewport={{ once: true, amount: 0.22, margin: "0px 0px -6% 0px" }}
      transition={{
        duration: reduce ? 0.4 : 0.9,
        ease: [0.22, 0.9, 0.24, 1],
        delay,
      }}
    >
      {children}
    </motion.div>
  );
}
