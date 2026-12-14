// src/components/activity-heatmap/activity-ranking-panel.tsx
// Pie del calendario de actividad: plegado es una barra con el título, las iniciales de los primeros y un chevrón;
// al abrirlo crece con un resorte hasta cubrir la tarjeta, las iniciales viajan a sus filas y entra el ranking.
// Sin animación si se pidió menos movimiento.
"use client";

import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import {
  HEADER_SPRING,
  INSTANT,
  ROW_OFFSET_PX,
  ROW_SPRING,
  SPRING,
} from "./activity-motion";
import { RankingAvatar, RankingAvatarStack } from "./ranking-avatar-stack";
import type { RankingEntry } from "./types";

type Props = {
  label: string;
  entries: readonly RankingEntry[];
  still: boolean;
};

export function ActivityRankingPanel({ label, entries, still }: Props) {
  const uid = useId();
  const panelId = `${uid}-panel`;
  const [open, setOpen] = useState(false);
  const spring = still ? INSTANT : SPRING;
  const kick = still ? {} : { x: ROW_OFFSET_PX, y: ROW_OFFSET_PX };

  // TRAMPA: el radio va en style y no en una clase: así motion lo corrige mientras el panel se escala; con
  // rounded-* o un borde, las esquinas y el trazo se deforman durante el resorte.
  return (
    <motion.div
      layout
      id={panelId}
      transition={spring}
      style={{ borderRadius: 16 }}
      className={cn(
        "absolute inset-x-2 bottom-2 z-10 flex flex-col overflow-hidden bg-popover/90 backdrop-blur-xl",
        open && "top-2",
      )}
    >
      <motion.div
        layout="position"
        transition={still ? INSTANT : HEADER_SPRING}
        className="flex items-center justify-between gap-3 px-3 py-2.5"
      >
        <span className="truncate text-sm">{label}</span>
        <div className="flex items-center gap-3">
          {!open && (
            <RankingAvatarStack
              entries={entries}
              idPrefix={uid}
              transition={spring}
            />
          )}
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={open ? "Cerrar el ranking" : "Ver todo el ranking"}
            onClick={() => setOpen((value) => !value)}
            className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <motion.span
              initial={false}
              animate={{ rotate: open ? 180 : 0 }}
              transition={spring}
              className="grid place-items-center"
            >
              <ChevronDown className="size-4" aria-hidden="true" />
            </motion.span>
          </button>
        </div>
      </motion.div>
      <AnimatePresence initial={false} mode="popLayout">
        {open && (
          <motion.ol
            key="list"
            layout="position"
            initial={{ opacity: 0, ...kick }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, ...kick }}
            transition={still ? INSTANT : ROW_SPRING}
            className="min-h-0 flex-1 overflow-y-auto px-0.5 pb-1"
          >
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="mx-1.5 flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm"
              >
                <RankingAvatar
                  entry={entry}
                  layoutId={`${uid}-${entry.id}`}
                  transition={spring}
                />
                <span className="flex-1 truncate">{entry.name}</span>
                <span className="text-muted-foreground tabular-nums">
                  {entry.detail}
                </span>
              </li>
            ))}
          </motion.ol>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
