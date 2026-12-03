// src/features/assets/components/piece-trajectory-lanes.tsx
// Recorrido de una pieza en carriles: una fila por equipo o almacén, la pieza como una barra que salta de fila en
// el tiempo y un trazo punteado en cada salto (AGENTS.md §2.12). Se lee de un vistazo por cuántos equipos pasó.
import { cn } from "@/lib/utils";
import type { TrajectorySegmentView } from "../types";

const LANE_PX = 44;
const DAY = new Intl.DateTimeFormat("es-BO", {
  dateStyle: "medium",
  timeZone: "America/La_Paz",
});

type Props = { segments: TrajectorySegmentView[]; now: string };

export function PieceTrajectoryLanes({ segments, now }: Props) {
  if (segments.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        Esta pieza todavía no tiene movimientos a la vista.
      </p>
    );
  const lanes = [...new Map(segments.map((s) => [s.placeId, s])).values()];
  const laneOf = (placeId: string) =>
    lanes.findIndex((l) => l.placeId === placeId);
  const start = Date.parse(segments[0].from);
  const end = Math.max(Date.parse(now), start + 1);
  const pct = (iso: string | null) =>
    ((Date.parse(iso ?? now) - start) / (end - start)) * 100;
  const center = (lane: number) => lane * LANE_PX + LANE_PX / 2;
  const current = segments.at(-1);
  return (
    <figure
      className="grid gap-2"
      aria-label={`Pasó por ${lanes.length} lugares`}
    >
      <div className="grid grid-cols-[9rem_1fr] gap-x-3">
        <ul className="grid" style={{ gridAutoRows: `${LANE_PX}px` }}>
          {lanes.map((lane) => (
            <li
              key={lane.placeId}
              className="flex min-w-0 items-center text-sm"
            >
              <span
                className={cn(
                  "truncate",
                  lane.kind === "ASSET"
                    ? "font-mono text-xs"
                    : "text-muted-foreground",
                  lane.placeId === current?.placeId &&
                    "font-semibold text-foreground",
                )}
              >
                {lane.placeName}
              </span>
            </li>
          ))}
        </ul>
        <div
          className="relative rounded-lg bg-muted/30"
          style={{ height: lanes.length * LANE_PX }}
        >
          {lanes.map((lane, i) => (
            <div
              key={lane.placeId}
              aria-hidden="true"
              className="absolute inset-x-0 border-t border-dashed border-border/60"
              style={{ top: center(i) }}
            />
          ))}
          {segments.map((s, i) => {
            const lane = laneOf(s.placeId);
            const left = pct(s.from);
            const width = Math.max(pct(s.until) - left, 1.5);
            const prev = i > 0 ? laneOf(segments[i - 1].placeId) : null;
            return (
              <div key={`${s.placeId}-${s.from}`} aria-hidden="true">
                {prev !== null && prev !== lane && (
                  <div
                    className="absolute border-l-2 border-dashed border-warning"
                    style={{
                      left: `${left}%`,
                      top: Math.min(center(prev), center(lane)),
                      height: Math.abs(center(prev) - center(lane)),
                    }}
                  />
                )}
                <div
                  className={cn(
                    "absolute h-3.5 -translate-y-1/2 rounded-full",
                    s.kind === "ASSET"
                      ? "bg-primary"
                      : "bg-muted-foreground/50",
                  )}
                  style={{
                    left: `${left}%`,
                    width: `${width}%`,
                    top: center(lane),
                  }}
                />
                {s.until === null && (
                  <span
                    className="absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-background"
                    style={{
                      left: `${Math.min(left + width, 100)}%`,
                      top: center(lane),
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
      <figcaption className="flex justify-between pl-[9.75rem] text-xs text-muted-foreground tabular-nums">
        <span>{DAY.format(start)}</span>
        <span>Hoy</span>
      </figcaption>
    </figure>
  );
}
