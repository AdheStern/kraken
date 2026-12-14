// src/components/activity-heatmap/activity-motion.ts
// Tiempos y resortes del calendario de actividad, en un solo lugar para que la cuadrícula, los meses, el globo y
// el panel del ranking se muevan con la misma familia de curvas.
import type { Transition } from "motion/react";

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const INSTANT: Transition = { duration: 0 };

export const SPRING: Transition = {
  type: "spring",
  bounce: 0.2,
  duration: 0.62,
};
export const HEADER_SPRING: Transition = { ...SPRING, bounce: 0.45 };
export const ROW_SPRING: Transition = { ...SPRING, bounce: 0.26, delay: 0.08 };
export const ROW_OFFSET_PX = 16;

export const CELL_FADE = { duration: 0.2, ease: EASE_OUT } as const;
export const COLUMN_STAGGER_S = 0.012;
export const TOOLTIP_FADE: Transition = { duration: 0.14, ease: EASE_OUT };
export const LABEL_REVEAL = { duration: 0.45, ease: EASE_OUT } as const;
export const LABEL_BLUR_PX = 6;

// REGLA: los meses aparecen cuando el barrido de columnas termina, no antes.
export function sweepEndSeconds(columns: number): number {
  return Math.max(0, columns - 1) * COLUMN_STAGGER_S + CELL_FADE.duration;
}
