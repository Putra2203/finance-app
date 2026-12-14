import type { Transition } from "motion/react";

/**
 * Centralized Compound Experience 2.0 motion physics (Direction B — Neo Physical Wallet).
 * Matches design-exploration/B-SPEC.md §2.3 1:1.
 */
export const springs = {
  /** ~180 ms, no overshoot — taps, toggles, chips, notification snap-back */
  snap: { type: "spring", stiffness: 520, damping: 38, mass: 1 } as const satisfies Transition,
  /** ~320 ms, calm settle — bottom sheets, view transitions, arc menu */
  smooth: { type: "spring", stiffness: 220, damping: 27, mass: 1 } as const satisfies Transition,
  /** ~450 ms, ~6% overshoot — card stack drag release, shared-layout expansion, initial fan */
  lively: { type: "spring", stiffness: 260, damping: 18, mass: 1 } as const satisfies Transition,
  /** ~700 ms, unhurried — animated financial values */
  gentle: { type: "spring", stiffness: 90, damping: 20, mass: 1 } as const satisfies Transition,
} as const;

export const durations = {
  micro: 0.12,
  short: 0.2,
  med: 0.32,
  long: 0.56,
} as const;

export const easings = {
  out: [0.2, 0.8, 0.2, 1] as const,
  inOut: [0.65, 0, 0.35, 1] as const,
} as const;

export const springRaw = {
  snap: { stiffness: 520, damping: 38 },
  smooth: { stiffness: 220, damping: 27 },
  lively: { stiffness: 260, damping: 18 },
  gentle: { stiffness: 90, damping: 20 },
} as const;
