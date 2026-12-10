// src/components/activity-heatmap/activity-legend.tsx
// Escala del calendario de actividad, de menos a más; es decorativa porque cada día ya dice su valor.
import { ActivityCell } from "./activity-cell";
import type { HeatLevel } from "./types";

const SCALE: HeatLevel[] = [0, 1, 2, 3, 4];

export function ActivityLegend() {
  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-end gap-1 text-[11px] text-muted-foreground"
    >
      <span className="mr-0.5">Menos</span>
      {SCALE.map((level) => (
        <ActivityCell key={level} level={level} className="size-2.5" />
      ))}
      <span className="ml-0.5">Más</span>
    </div>
  );
}
