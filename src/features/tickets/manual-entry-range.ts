// src/features/tickets/manual-entry-range.ts
// Instantes de un tramo manual escrito como fecha y horas de La Paz (AGENTS.md §2.6, regla 5). Un fin menor que el
// inicio termina al día siguiente: el trabajo nocturno (22:00 a 01:00) se carga en un solo tramo.
import { fromZonedTime } from "date-fns-tz";
import { BUSINESS_TIME_ZONE } from "@/domain/calendar/business-date";
import { addDays } from "@/domain/dashboards/engineer-weekly";

export type ManualEntryRange = {
  startedAt: string;
  endedAt: string;
  endDate: string;
  endsNextDay: boolean;
};

// POR QUÉ: «HH:mm» en 24 h se compara bien como texto.
export function toManualEntryRange(
  date: string,
  start: string,
  end: string,
): ManualEntryRange {
  const endsNextDay = end < start;
  const endDate = endsNextDay ? addDays(date, 1) : date;
  return {
    startedAt: toInstant(date, start),
    endedAt: toInstant(endDate, end),
    endDate,
    endsNextDay,
  };
}

const toInstant = (date: string, time: string) =>
  fromZonedTime(`${date}T${time}`, BUSINESS_TIME_ZONE).toISOString();
