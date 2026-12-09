// src/domain/calendar/business-days.ts
// Días hábiles de una ciudad: los que tienen franjas de oficina y no son feriado (AGENTS.md §2.5). Trabaja con
// fechas civiles "yyyy-MM-dd" de La Paz, como los feriados del calendario.
import type { BusinessCalendar } from "./business-calendar";

const DAY_MS = 86_400_000;
const MAX_SCAN_DAYS = 400;

export function isBusinessDay(
  civilDate: string,
  calendar: BusinessCalendar,
): boolean {
  if (calendar.holidays.has(civilDate)) return false;
  const weekday = isoWeekday(civilDate);
  return calendar.slots.some(
    (s) => s.weekday === weekday && s.endMinute > s.startMinute,
  );
}

// Devuelve el n-ésimo día hábil posterior a civilDate; null si la ciudad no tiene días hábiles.
export function addBusinessDays(
  civilDate: string,
  n: number,
  calendar: BusinessCalendar,
): string | null {
  if (n <= 0) return civilDate;
  let current = civilDate;
  let remaining = n;
  for (let scanned = 0; scanned < MAX_SCAN_DAYS + n * 7; scanned++) {
    current = nextDay(current);
    if (isBusinessDay(current, calendar)) {
      remaining--;
      if (remaining === 0) return current;
    }
  }
  return null;
}

function toUtcMidnight(civilDate: string): number {
  return Date.parse(`${civilDate}T00:00:00Z`);
}

function nextDay(civilDate: string): string {
  return new Date(toUtcMidnight(civilDate) + DAY_MS).toISOString().slice(0, 10);
}

// REGLA: weekday ISO 1 = lunes … 7 = domingo, como ScheduleSlot.
function isoWeekday(civilDate: string): number {
  const day = new Date(toUtcMidnight(civilDate)).getUTCDay();
  return day === 0 ? 7 : day;
}
