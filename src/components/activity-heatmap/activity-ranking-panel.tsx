// src/components/activity-heatmap/activity-ranking-panel.tsx
// Pie del calendario de actividad: plegado es una barra con el título, las iniciales de los primeros y un chevrón;
// al abrirlo crece con un resorte hasta cubrir la tarjeta y muestra el ranking. Sin animación si se pidió menos
// movimiento.
"use client";

import { ChevronUp } from "lucide-react";
import { AnimatePresence, motion, type Transition } from "motion/react";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { RankingAvatarStack } from "./ranking-avatar-stack";
import type { RankingEntry } from "./types";

const GROW: Transition = {
  type: "spring",
  stiffness: 380,
  damping: 34,
  mass: 0.9,
};
const INSTANT: Transition = { duration: 0 };

type Props = {
  label: string;
  entries: readonly RankingEntry[];
  still: boolean;
};

export function ActivityRankingPanel({ label, entries, still }: Props) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const motionFor = still ? INSTANT : GROW;
  return (
    <motion.div
      layout
      transition={motionFor}
      className={cn(
        "absolute inset-x-2 bottom-2 z-10 flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-popover/95 shadow-sm backdrop-blur-md",
        open && "top-2",
      )}
    >
      <PanelToggle
        label={label}
        entries={entries}
        open={open}
        listId={listId}
        still={still}
        onToggle={() => setOpen((value) => !value)}
      />
      <AnimatePresence initial={false}>
        {open && <RankingList id={listId} entries={entries} still={still} />}
      </AnimatePresence>
    </motion.div>
  );
}

type ToggleProps = {
  label: string;
  entries: readonly RankingEntry[];
  open: boolean;
  listId: string;
  still: boolean;
  onToggle: () => void;
};

function PanelToggle({
  label,
  entries,
  open,
  listId,
  still,
  onToggle,
}: ToggleProps) {
  const motionFor = still ? INSTANT : GROW;
  return (
    <motion.button
      layout="position"
      transition={motionFor}
      type="button"
      aria-expanded={open}
      aria-controls={listId}
      onClick={onToggle}
      className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <span className="flex-1 truncate">{label}</span>
      <AnimatePresence initial={false}>
        {!open && (
          <motion.span
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={still ? INSTANT : { duration: 0.15 }}
          >
            <RankingAvatarStack entries={entries} />
          </motion.span>
        )}
      </AnimatePresence>
      <motion.span
        animate={{ rotate: open ? 180 : 0 }}
        transition={motionFor}
        className="grid size-6 place-items-center rounded-full bg-muted text-muted-foreground"
      >
        <ChevronUp className="size-4" aria-hidden="true" />
        <span className="sr-only">{open ? "Cerrar" : "Ver todos"}</span>
      </motion.span>
    </motion.button>
  );
}

function RankingList({
  id,
  entries,
  still,
}: {
  id: string;
  entries: readonly RankingEntry[];
  still: boolean;
}) {
  return (
    <motion.ol
      id={id}
      initial={{ opacity: 0, y: still ? 0 : 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={still ? INSTANT : { duration: 0.2, delay: 0.06 }}
      className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-1.5"
    >
      {entries.map((entry, index) => (
        <li
          key={entry.id}
          className="flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm"
        >
          <span className="w-4 text-right text-xs text-muted-foreground tabular-nums">
            {index + 1}
          </span>
          <span className="flex-1 truncate">{entry.name}</span>
          <span className="text-muted-foreground tabular-nums">
            {entry.detail}
          </span>
        </li>
      ))}
    </motion.ol>
  );
}
