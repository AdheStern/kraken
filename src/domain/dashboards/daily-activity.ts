// src/domain/dashboards/daily-activity.ts
// Atenciones por día de La Paz (tickets distintos en que un ingeniero registró tiempo ese día), su nivel de
// intensidad y el ranking de quién o dónde hubo más, para el calendario de actividad del ingeniero y del equipo
// (AGENTS.md §6, decisión 2026-12-10). Sin montos (regla 12).
import { fromZonedTime } from "date-fns-tz";
import { BUSINESS_TIME_ZONE, toBusinessDate } from "../calendar/business-date";
import type { TimeInterval } from "../calendar/split-by-business-hours";
import { clip } from "./engineer-performance";
import { addDays } from "./engineer-weekly";

export type ActivityLevel = 0 | 1 | 2 | 3 | 4;

export type AttentionEntry = TimeInterval & {
  userId: string;
  ticketId: string;
};

// Una atención: un ingeniero, un ticket y un día de La Paz, con los minutos reales que le dedicó ese día.
export type AttentionDay = {
  date: string;
  userId: string;
  ticketId: string;
  minutes: number;
};

export type DayTotals = { attentions: number; minutes: number };

export type RankedItem = { key: string; label: string; count: number };

const MINUTE_MS = 60_000;

// POR QUÉ: umbrales fijos y no cuantiles, para que un día valga lo mismo en cualquier ingeniero y periodo: nivel 1
// con 1 atención, 2 con 2–3, 3 con 4–5 y 4 con 6 o más. En el equipo se multiplican por sus ingenieros.
const LEVEL_FLOORS = [1, 2, 4, 6] as const;

// REGLA: el día es el de La Paz (regla 5); un registro que cruza la medianoche es una atención en cada día.
export function toAttentionDays(
  entries: readonly AttentionEntry[],
  window: TimeInterval,
): AttentionDay[] {
  const ms = new Map<string, AttentionDay & { ms: number }>();
  for (const entry of entries.flatMap((e) => clip(e, window))) {
    for (const piece of splitAtMidnight(entry)) {
      const date = toBusinessDate(piece.start);
      const key = `${date}|${entry.userId}|${entry.ticketId}`;
      const day = ms.get(key) ?? { ...entry, date, minutes: 0, ms: 0 };
      day.ms += piece.end.getTime() - piece.start.getTime();
      ms.set(key, day);
    }
  }
  return [...ms.values()].map(({ date, userId, ticketId, ms: total }) => ({
    date,
    userId,
    ticketId,
    minutes: Math.floor(total / MINUTE_MS),
  }));
}

export function totalsByDay(
  days: readonly AttentionDay[],
): Map<string, DayTotals> {
  const totals = new Map<string, DayTotals>();
  for (const day of days) {
    const current = totals.get(day.date) ?? { attentions: 0, minutes: 0 };
    totals.set(day.date, {
      attentions: current.attentions + 1,
      minutes: current.minutes + day.minutes,
    });
  }
  return totals;
}

export function toAttentionLevel(
  attentions: number,
  engineers = 1,
): ActivityLevel {
  const scale = Math.max(1, engineers);
  return LEVEL_FLOORS.filter(
    (floor, i) => attentions >= (i === 0 ? floor : floor * scale),
  ).length as ActivityLevel;
}

// Cada elemento es una atención; los primeros `limit` por cantidad, con empates por nombre y luego por clave.
export function rankByAttentions(
  items: readonly { key: string; label: string }[],
  limit: number,
): RankedItem[] {
  const counts = new Map<string, RankedItem>();
  for (const { key, label } of items) {
    const current = counts.get(key) ?? { key, label, count: 0 };
    counts.set(key, { ...current, count: current.count + 1 });
  }
  return [...counts.values()]
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.label.localeCompare(b.label, "es") ||
        a.key.localeCompare(b.key),
    )
    .slice(0, limit);
}

// Instante en que empieza un día civil de La Paz.
export function startOfBusinessDay(date: string): Date {
  return fromZonedTime(`${date}T00:00:00`, BUSINESS_TIME_ZONE);
}

function splitAtMidnight(interval: TimeInterval): TimeInterval[] {
  const pieces: TimeInterval[] = [];
  let start = interval.start;
  while (start < interval.end) {
    const midnight = startOfBusinessDay(addDays(toBusinessDate(start), 1));
    const end = midnight < interval.end ? midnight : interval.end;
    pieces.push({ start, end });
    start = end;
  }
  return pieces;
}
