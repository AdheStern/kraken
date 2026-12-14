// src/components/activity-heatmap/activity-month-row.tsx
// Fila de meses sobre el calendario de actividad: una pista por columna de semana, con el nombre del mes en la
// columna de su día 1. Usa la misma grilla de columnas que los días y aparece desenfocándose tras el barrido.
"use client";

import { motion } from "motion/react";
import { LABEL_BLUR_PX, LABEL_REVEAL } from "./activity-motion";

type Props = { marks: (string | null)[]; delay: number; still: boolean };

export function ActivityMonthRow({ marks, delay, still }: Props) {
  return (
    <motion.div
      aria-hidden="true"
      className="grid h-4 auto-cols-[0.75rem] grid-flow-col gap-[3px] text-[10px] leading-none text-muted-foreground"
      initial={
        still ? false : { opacity: 0, filter: `blur(${LABEL_BLUR_PX}px)` }
      }
      animate={{ opacity: 1, filter: "blur(0px)" }}
      transition={{ ...LABEL_REVEAL, delay: still ? 0 : delay }}
    >
      {marks.map((mark, column) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: la columna es la identidad de la pista.
          key={column}
          className="relative"
        >
          {mark && (
            <span className="absolute top-0 left-0 whitespace-nowrap">
              {mark}
            </span>
          )}
        </span>
      ))}
    </motion.div>
  );
}
