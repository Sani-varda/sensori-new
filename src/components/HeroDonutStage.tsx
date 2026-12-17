"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

export function HeroDonutStage() {
  const [hidden, setHidden] = React.useState(false);
  const reduce = useReducedMotion() ?? false;

  return (
    <div className="pointer-events-none relative flex h-full w-full items-center justify-center overflow-hidden">
      <AnimatePresence mode="wait">
        {!hidden ? (
          <motion.div
            key="hero-donut-runner"
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: "-38vw", y: 0, scale: 0.85 }}
            animate={
              reduce
                ? { opacity: 1 }
                : {
                    x: ["-38vw", "-18vw", "0vw", "18vw", "36vw"],
                    y: [0, -70, 12, -55, 16],
                    rotate: [-14, 4, 16, 28, 42],
                    scale: [0.9, 1.04, 1, 0.96, 0.72],
                    opacity: [0, 1, 1, 0.95, 0],
                  }
            }
            exit={
              reduce
                ? { opacity: 0 }
                : { scale: 0.2, opacity: 0, rotate: 90, transition: { duration: 0.35, ease: "easeIn" } }
            }
            transition={
              reduce
                ? { duration: 0.3 }
                : {
                    duration: 4.8,
                    repeat: Infinity,
                    repeatDelay: 0.4,
                    ease: "easeInOut",
                    times: [0, 0.25, 0.5, 0.78, 1],
                  }
            }
            className="pointer-events-auto flex flex-col items-center"
          >
            <button
              type="button"
              onClick={() => setHidden(true)}
              aria-label="Click donut to make it disappear"
              title="Click to make donut disappear"
              className="group cursor-pointer border-0 bg-transparent p-0 focus:outline-none"
            >
              <img
                src="/assets/chocolate-donut-fixed.svg"
                alt="BERRÉ NOIR chocolate berry donut"
                className="h-auto w-[clamp(180px,28vw,360px)] drop-shadow-[0_28px_36px_rgba(24,2,6,0.52)] transition-transform duration-200 group-hover:scale-105 select-none"
              />
            </button>
          </motion.div>
        ) : (
          <motion.button
            key="hero-donut-restore"
            type="button"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            onClick={() => setHidden(false)}
            className="pointer-events-auto cursor-pointer rounded-full border border-white/35 bg-black/30 px-5 py-2 text-xs font-medium tracking-widest text-white uppercase backdrop-blur-md transition hover:bg-white hover:text-[#450208]"
          >
            Show Donut
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

export default HeroDonutStage;
