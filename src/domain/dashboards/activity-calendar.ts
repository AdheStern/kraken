// src/domain/dashboards/activity-calendar.ts
// Arma el calendario de actividad (semanas de lunes a domingo × 7 días, con sus atenciones y su nivel) y las
// semanas de la carga semanal, en días de La Paz (AGENTS.md §6, decisión 2026-12-10).
import {
  type ActivityLevel,
  type DayTotals,
  toAttentionLevel,
} from "./daily-activity";
import { addDays, mondayOf } from "./engineer-weekly";

export type ActivityDay = {
  date: string;
  attentions: number;
  minutes: number;
  level: ActivityLevel;
  isFuture: boolean;
};

const MONTH_SHORT = new Intl.DateTimeFormat("es-BO", {
  month: "short",
  timeZone: "UTC",
});
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// `weeks` columnas que terminan en la semana de `today`; los días posteriores a hoy quedan marcados como futuros.
// `engineers` escala los niveles cuando el calendario es de un equipo.
export function buildActivityWeeks(
  totals: ReadonlyMap<string, DayTotals>,
  today: string,
  weeks: number,
  engineers = 1,
): ActivityDay[][] {
  const first = addDays(mondayOf(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) =>
    weekDays(addDays(first, 7 * w)).map((date) => {
      const isFuture = date > today;
      const day = isFuture ? undefined : totals.get(date);
      const attentions = day?.attentions ?? 0;
      return {
        date,
        attentions,
        minutes: day?.minutes ?? 0,
        level: toAttentionLevel(attentions, engineers),
        isFuture,
      };
    }),
  );
}

export function weekDays(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, d) => addDays(weekStart, d));
}

// La semana pedida en la URL (cualquier día la ubica en su lunes); sin una fecha válida, la de hoy.
export function toWeekStart(value: string | undefined, today: string): string {
  if (!value || !ISO_DATE.test(value)) return mondayOf(today);
  const parsed = new Date(`${value}T00:00:00Z`);
  // TRAMPA: Date acepta el 2026-02-30 y lo corre al 2 de marzo; esa fecha no es la que se pidió.
  const isReal =
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value;
  return mondayOf(isReal ? value : today);
}

// El nombre corto del mes sobre la columna que contiene su día 1; las demás columnas van sin nombre.
export function toMonthMarks(
  weeks: readonly (readonly { date: string }[])[],
): (string | null)[] {
  return weeks.map((week) => {
    const first = week.find((day) => day.date.endsWith("-01"));
    return first
      ? MONTH_SHORT.format(new Date(`${first.date}T00:00:00Z`)).replace(".", "")
      : null;
  });
}
