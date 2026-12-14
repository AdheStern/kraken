// src/components/otp-input/otp-input-motion.ts
// Resortes, rodado de los dígitos, sacudida del error, trazo del acierto y parpadeo del cursor del campo de código.
import type { Transition } from "motion/react";

export const INSTANT: Transition = { duration: 0 };
export const ROLL_SPRING: Transition = {
  type: "spring",
  stiffness: 500,
  damping: 34,
};
export const CARET_SPRING: Transition = {
  type: "spring",
  stiffness: 500,
  damping: 40,
};
export const BLINK: Transition = {
  duration: 1.1,
  times: [0, 0.5, 0.5, 1],
  repeat: Number.POSITIVE_INFINITY,
  ease: "linear",
};

// POR QUÉ: un dígito borrado baja y uno reemplazado sube, para que se lea hacia dónde fue el cambio.
export const ROLL = {
  initial: { y: "110%" },
  exit: (cleared: boolean) => ({ y: cleared ? "110%" : "-110%" }),
};

export const SHAKE = [0, -5, 4, -2, 0];
export const SHAKE_TRANSITION: Transition = { duration: 0.32, ease: "easeOut" };

export const toRingDraw = (index: number): Transition => ({
  duration: 0.45,
  ease: "easeOut",
  delay: 0.15 + index * 0.05,
});
