import { useEffect, useRef, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import gsap from "gsap";

/**
 * GSAP staggered entrance for child cards/rows.
 * Respects prefers-reduced-motion automatically.
 */
export function GsapStaggerGroup({
  children,
  className = "",
  stagger = 0.045,
  yOffset = 14,
  triggerKey,
}: {
  children: ReactNode;
  className?: string;
  stagger?: number;
  yOffset?: number;
  triggerKey?: string | number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      const targets = Array.from(el.children);
      if (targets.length === 0) return;
      gsap.fromTo(
        targets,
        { opacity: 0, y: yOffset },
        {
          opacity: 1,
          y: 0,
          duration: 0.38,
          stagger,
          ease: "power3.out",
          clearProps: "transform,opacity",
        },
      );
    }, el);

    return () => ctx.revert();
  }, [stagger, yOffset, triggerKey]);

  return (
    <div ref={containerRef} className={className}>
      {children}
    </div>
  );
}

/**
 * Smooth spring page/tab content transition powered by Framer Motion.
 */
export function MotionPageTransition({
  transitionKey,
  children,
  className = "",
}: {
  transitionKey: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={transitionKey}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
