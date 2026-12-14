// src/components/activity-heatmap/activity-grid.tsx
// Calendario de semanas: siete filas (lunes arriba) y una columna por semana, con los meses encima. Al montarse,
// los días aparecen en un barrido de columnas de izquierda a derecha y luego los meses. Abre en la semana más
// reciente y, si no cabe, se desplaza hacia atrás. Para el lector de pantalla es una imagen con su resumen.
"use client";

import { AnimatePresence, motion } from "motion/react";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { ActivityCell } from "./activity-cell";
import { ActivityMonthRow } from "./activity-month-row";
import {
  CELL_FADE,
  COLUMN_STAGGER_S,
  sweepEndSeconds,
} from "./activity-motion";
import { ActivityTooltip, type TooltipAnchor } from "./activity-tooltip";
import type { HeatDay } from "./types";

const DAYS_PER_WEEK = 7;

type Props = {
  weeks: readonly (readonly HeatDay[])[];
  marks: (string | null)[];
  summary: string;
  still: boolean;
};

export function ActivityGrid({ weeks, marks, summary, still }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState<TooltipAnchor | null>(null);

  // POR QUÉ: lo reciente importa más; en pantallas angostas el año no cabe y se muestra su final.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  return (
    <div
      ref={scroller}
      role="img"
      aria-label={summary}
      className="overflow-x-auto pb-1 [scrollbar-width:thin]"
      onScroll={() => setAnchor(null)}
    >
      <div className="flex w-max flex-col gap-1.5">
        <ActivityMonthRow
          marks={marks}
          delay={sweepEndSeconds(weeks.length)}
          still={still}
        />
        <div
          className="grid grid-flow-col grid-rows-7 gap-[3px]"
          onPointerOver={(event) => {
            // TRAMPA: el puntero pasa por los 3 px entre días; ahí se conserva el globo para que no parpadee.
            if (event.target === event.currentTarget) return;
            setAnchor(toAnchor(event));
          }}
          onPointerLeave={() => setAnchor(null)}
        >
          {weeks.flat().map((day, index) => (
            <motion.span
              key={day.date}
              data-tip={day.tip ?? undefined}
              className="block"
              initial={still ? false : { opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                ...CELL_FADE,
                delay: still
                  ? 0
                  : Math.floor(index / DAYS_PER_WEEK) * COLUMN_STAGGER_S,
              }}
            >
              <ActivityCell
                level={day.level}
                className={day.tip === null ? "bg-transparent" : undefined}
              />
            </motion.span>
          ))}
        </div>
      </div>
      <AnimatePresence>
        {anchor && (
          <ActivityTooltip key="tooltip" anchor={anchor} still={still} />
        )}
      </AnimatePresence>
    </div>
  );
}

function toAnchor(event: PointerEvent<HTMLDivElement>): TooltipAnchor | null {
  const cell = (event.target as HTMLElement).closest<HTMLElement>("[data-tip]");
  const text = cell?.dataset.tip;
  if (!cell || !text) return null;
  const rect = cell.getBoundingClientRect();
  return { text, centerX: rect.left + rect.width / 2, top: rect.top };
}
