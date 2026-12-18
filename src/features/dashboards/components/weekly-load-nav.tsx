// src/features/dashboards/components/weekly-load-nav.tsx
// Cambio de semana de la carga semanal: anterior, siguiente (nunca una semana futura) y la actual, en la URL
// (`?vista=carga&semana=`) para compartir el corte (AGENTS.md §6, decisión 2026-12-10).
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { WeeklyLoad } from "../workload-types";

const dayMonth = new Intl.DateTimeFormat("es-BO", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const LINK =
  "inline-flex h-9 items-center gap-1 rounded-lg border border-input px-3 text-sm font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

export function WeeklyLoadNav({
  load,
  area,
}: {
  load: WeeklyLoad;
  area: string | null;
}) {
  const href = (week?: string) => {
    const params = new URLSearchParams({ vista: "carga" });
    if (week) params.set("semana", week);
    if (area) params.set("area", area);
    return `/tableros/ingenieros?${params.toString()}`;
  };
  const label = (date: string) =>
    dayMonth.format(new Date(`${date}T00:00:00Z`));
  return (
    <nav
      aria-label="Semana"
      className="flex flex-wrap items-center justify-between gap-2"
    >
      <p className="text-sm font-medium">
        Semana del {label(load.days[0] ?? load.weekStart)} al{" "}
        {label(load.days[6] ?? load.weekStart)}
      </p>
      <div className="flex gap-2">
        <Link scroll={false} href={href(load.previousWeek)} className={LINK}>
          <ChevronLeft className="size-4" aria-hidden="true" />
          Anterior
        </Link>
        {load.nextWeek ? (
          <>
            <Link scroll={false} href={href(load.nextWeek)} className={LINK}>
              Siguiente
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              scroll={false}
              href={href()}
              className={cn(LINK, "border-primary/40")}
            >
              Esta semana
            </Link>
          </>
        ) : (
          <span
            aria-disabled="true"
            className={cn(LINK, "pointer-events-none opacity-50")}
          >
            Siguiente
            <ChevronRight className="size-4" aria-hidden="true" />
          </span>
        )}
      </div>
    </nav>
  );
}
