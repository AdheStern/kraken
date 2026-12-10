// src/components/activity-heatmap/activity-cell.tsx
// Un día del calendario de actividad: un cuadrado con el color primario del tema mezclado según su nivel, así se
// ve igual de claro en el tema claro y en el oscuro.
import { cn } from "@/lib/utils";
import type { HeatLevel } from "./types";

const MIX_PCT: Record<Exclude<HeatLevel, 0>, number> = {
  1: 28,
  2: 50,
  3: 74,
  4: 100,
};

export function ActivityCell({
  level,
  className,
}: {
  level: HeatLevel;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "block size-3 rounded-[4px]",
        level === 0 && "bg-muted",
        className,
      )}
      style={
        level === 0
          ? undefined
          : {
              backgroundColor: `color-mix(in oklab, var(--primary) ${MIX_PCT[level]}%, transparent)`,
            }
      }
    />
  );
}
