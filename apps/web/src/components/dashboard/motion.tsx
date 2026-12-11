"use client";

import { AnimatePresence, LazyMotion, MotionConfig, domMax, m } from "motion/react";

import { cn } from "@settle/ui/lib/utils";

// The dashboard's motion vocabulary. Everything here answers a cause: a
// selection moved, a value changed, a row arrived or left. Nothing plays on
// its own, nothing loops, and the same ease as the landing page keeps the two
// surfaces feeling like one product. Transform and opacity only.

/** Same curve as the landing page (`components/landing/motion.tsx`). */
export const EASE = [0.22, 1, 0.36, 1] as const;

/** Selection indicators sliding between options. */
export const SLIDE = { type: "tween", duration: 0.24, ease: EASE } as const;

/**
 * One provider for the signed-in app. `domMax` (rather than the landing
 * page's `domAnimation`) because the sliding indicators use shared layout.
 * `reducedMotion="user"` turns every transform off under the OS setting.
 */
export function DashboardMotion({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.2, ease: EASE }}>
      <LazyMotion features={domMax} strict>
        {children}
      </LazyMotion>
    </MotionConfig>
  );
}

/**
 * A selection indicator shared between siblings. Render it inside the active
 * option only; motion slides it from the previous one. `id` must be unique
 * per control on the page.
 */
export function SelectionPill({ id, className }: { id: string; className?: string }) {
  return (
    <m.span
      aria-hidden
      layoutId={id}
      transition={SLIDE}
      className={cn("absolute inset-0 -z-10 rounded-full bg-accent", className)}
    />
  );
}

/**
 * A value that changes in place (a total after an expense, a net after a
 * payment): the old value lifts out, the new one settles in. The first render
 * does not animate, so pages never "count up" on load.
 */
export function ChangingValue({
  value,
  children,
  className,
}: {
  /** What identifies the value; a change of key is what animates. */
  value: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("relative inline-grid", className)}>
      <AnimatePresence initial={false}>
        <m.span
          key={value}
          className="col-start-1 row-start-1"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: EASE }}
        >
          {children ?? value}
        </m.span>
      </AnimatePresence>
    </span>
  );
}

/**
 * Rows that arrive or leave after the page has loaded (a new expense, a
 * settled balance) fade and drop in; neighbours shift instead of jumping.
 * Rows present on first render are left alone.
 */
export function ListMotion({ children }: { children: React.ReactNode }) {
  return <AnimatePresence initial={false}>{children}</AnimatePresence>;
}

export const rowMotion = {
  layout: "position" as const,
  initial: { opacity: 0, y: -4 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, transition: { duration: 0.12 } },
  transition: { duration: 0.24, ease: EASE },
};

export { m };
