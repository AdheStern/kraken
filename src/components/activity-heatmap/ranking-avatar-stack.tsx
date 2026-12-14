// src/components/activity-heatmap/ranking-avatar-stack.tsx
// Iniciales de una persona del ranking. Llevan un layoutId compartido: al abrir el panel, las de la pila plegada
// viajan a su fila de la lista y vuelven al cerrarlo.
"use client";

import { motion, type Transition } from "motion/react";
import { cn } from "@/lib/utils";
import type { RankingEntry } from "./types";

export const STACKED = 3;

type AvatarProps = {
  entry: RankingEntry;
  layoutId: string;
  transition: Transition;
  className?: string;
};

export function RankingAvatar({
  entry,
  layoutId,
  transition,
  className,
}: AvatarProps) {
  return (
    <motion.span
      layoutId={layoutId}
      transition={transition}
      aria-hidden="true"
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-medium text-primary ring-2 ring-popover",
        className,
      )}
    >
      {toInitials(entry.name)}
    </motion.span>
  );
}

export function RankingAvatarStack({
  entries,
  idPrefix,
  transition,
}: {
  entries: readonly RankingEntry[];
  idPrefix: string;
  transition: Transition;
}) {
  return (
    <span className="flex items-center">
      {entries.slice(0, STACKED).map((entry) => (
        <RankingAvatar
          key={entry.id}
          entry={entry}
          layoutId={`${idPrefix}-${entry.id}`}
          transition={transition}
          className="-ml-2 first:ml-0"
        />
      ))}
    </span>
  );
}

function toInitials(name: string): string {
  const words = name.split(/\s+/).filter((w) => /\p{L}|\d/u.test(w));
  return words
    .slice(0, 2)
    .map((w) => w.match(/[\p{L}\d]/u)?.[0]?.toUpperCase() ?? "")
    .join("");
}
