// src/components/activity-heatmap/activity-card.tsx
// Tarjeta del calendario de actividad: título y cifra del año, la cuadrícula de días, su escala y, si hay
// ranking, el panel del pie que se abre sobre la cuadrícula. Componente propio de Kraken; todo llega por props.
"use client";

import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { ActivityGrid } from "./activity-grid";
import { ActivityLegend } from "./activity-legend";
import { ActivityRankingPanel } from "./activity-ranking-panel";
import type { HeatDay, RankingEntry } from "./types";

type Props = {
  title: string;
  figure: string;
  summary: string;
  weeks: readonly (readonly HeatDay[])[];
  marks: (string | null)[];
  rankingLabel: string;
  ranking: readonly RankingEntry[];
  className?: string;
};

export function ActivityCard(props: Props) {
  const still = useReducedMotion() ?? false;
  const hasRanking = props.ranking.length > 0;
  return (
    <section
      aria-label={props.title}
      className={cn(
        "kr-solid relative flex flex-col gap-3 overflow-hidden rounded-3xl p-5",
        hasRanking && "pb-16",
        props.className,
      )}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-sm font-medium">{props.title}</h2>
        <p className="text-sm text-muted-foreground tabular-nums">
          {props.figure}
        </p>
      </header>
      <ActivityGrid
        weeks={props.weeks}
        marks={props.marks}
        summary={props.summary}
        still={still}
      />
      <ActivityLegend />
      {hasRanking && (
        <ActivityRankingPanel
          label={props.rankingLabel}
          entries={props.ranking}
          still={still}
        />
      )}
    </section>
  );
}
