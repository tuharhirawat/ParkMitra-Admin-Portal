/**
 * Design-system compliant motion variants and presets.
 * Constraints:
 * - 150-250ms duration
 * - ease-out curve
 * - opacity / transform only (gpu-accelerated)
 * - page fade with 8px slide
 * - list stagger <= 30ms on initial load
 * - respects prefers-reduced-motion
 */

export const pageTransitionVariants = {
  initial: (reducedMotion: boolean = false) => ({
    opacity: 0,
    y: reducedMotion ? 0 : 8,
  }),
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.2, // 200ms
      ease: [0.16, 1, 0.3, 1], // standard cubic-bezier ease-out
    },
  },
  exit: (reducedMotion: boolean = false) => ({
    opacity: 0,
    y: reducedMotion ? 0 : -8,
    transition: {
      duration: 0.15, // 150ms
      ease: [0.16, 1, 0.3, 1],
    },
  }),
};

export const modalTransitionVariants = {
  hidden: (reducedMotion: boolean = false) => ({
    opacity: 0,
    scale: reducedMotion ? 1 : 0.98,
    y: reducedMotion ? 0 : 8,
  }),
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      duration: 0.2,
      ease: [0.16, 1, 0.3, 1],
    },
  },
  exit: (reducedMotion: boolean = false) => ({
    opacity: 0,
    scale: reducedMotion ? 1 : 0.98,
    y: reducedMotion ? 0 : 8,
    transition: {
      duration: 0.15,
      ease: [0.16, 1, 0.3, 1],
    },
  }),
};

export const drawerTransitionVariants = {
  hidden: (reducedMotion: boolean = false) => ({
    opacity: 0,
    x: reducedMotion ? 0 : '100%',
  }),
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.22,
      ease: [0.16, 1, 0.3, 1],
    },
  },
  exit: (reducedMotion: boolean = false) => ({
    opacity: 0,
    x: reducedMotion ? 0 : '100%',
    transition: {
      duration: 0.18,
      ease: [0.16, 1, 0.3, 1],
    },
  }),
};

export const listContainerVariants = {
  hidden: { opacity: 0 },
  visible: (reducedMotion: boolean = false) => ({
    opacity: 1,
    transition: {
      staggerChildren: reducedMotion ? 0 : 0.03, // 30ms stagger
      duration: 0.2,
    },
  }),
};

export const listItemVariants = {
  hidden: (reducedMotion: boolean = false) => ({
    opacity: 0,
    y: reducedMotion ? 0 : 6,
  }),
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.18,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};
