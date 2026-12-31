// src/domain/dashboards/ticket-kpis.ts
// Indicadores de tickets: cumplimiento de SLA, mediana de resolución, registros tardíos y tiempo fuera de
// horario (AGENTS.md §2.6, §2.7 y §6).
import type { BusinessCalendar } from "../calendar/business-calendar";
import {
  splitByBusinessHours,
  type TimeInterval,
} from "../calendar/split-by-business-hours";
import {
  type TimedTicket,
  toResolutionStart,
} from "../tickets/resolution-start";
import { median, sharePct } from "./stats";

export type SlaOutcome = "EN_CURSO" | "PAUSADO" | "CUMPLIDO" | "INCUMPLIDO";

const MINUTE_MS = 60_000;

// REGLA: solo cuentan las mediciones cerradas; una en curso o en pausa aún puede cumplirse (§2.7).
export function slaCompliance(outcomes: readonly SlaOutcome[]) {
  const met = outcomes.filter((o) => o === "CUMPLIDO").length;
  const missed = outcomes.filter((o) => o === "INCUMPLIDO").length;
  return { met, missed, pct: sharePct(met, met + missed) };
}

// POR QUÉ: tiempo de calendario de la creación a la resolución: es lo que vive el cliente, no el reloj del SLA. El
// trabajo previo cargado cuenta desde su primer tramo y el programado, desde su fecha (toResolutionStart).
export function medianResolutionMinutes(
  tickets: readonly TimedTicket[],
): number | null {
  return median(
    tickets.flatMap((t) =>
      t.resolvedAt
        ? [
            Math.floor(
              (t.resolvedAt.getTime() - toResolutionStart(t).getTime()) /
                MINUTE_MS,
            ),
          ]
        : [],
    ),
  );
}

export function lateEntriesPct(
  entries: readonly { isLate: boolean }[],
): number | null {
  return sharePct(entries.filter((e) => e.isLate).length, entries.length);
}

// TRAMPA: el horario y los feriados son los de la ciudad del ticket, no los del ingeniero (§2.5).
export function outsideHoursShare(
  entries: readonly (TimeInterval & { calendar: BusinessCalendar })[],
) {
  let insideMs = 0;
  let outsideMs = 0;
  for (const entry of entries) {
    for (const segment of splitByBusinessHours(entry, entry.calendar)) {
      const ms = segment.end.getTime() - segment.start.getTime();
      if (segment.isInside) insideMs += ms;
      else outsideMs += ms;
    }
  }
  return {
    insideMinutes: Math.round(insideMs / MINUTE_MS),
    outsideMinutes: Math.round(outsideMs / MINUTE_MS),
    outsidePct: sharePct(outsideMs, insideMs + outsideMs),
  };
}

// Satisfacción del cliente con las resoluciones del periodo (§2.11, decisión 2026-11-05): % conforme sobre las
// respuestas y promedio de las notas de los conformes, con un decimal. Las resoluciones sin respuesta en el plazo
// no cuentan como conformes: solo bajan la tasa de respuesta (decisión 2026-12-09).
export function customerSatisfaction(
  answers: readonly { isSatisfied: boolean; rating: number | null }[],
  unanswered = 0,
) {
  const ratings = answers.flatMap((a) =>
    a.isSatisfied && a.rating !== null ? [a.rating] : [],
  );
  return {
    answers: answers.length,
    unanswered,
    responseRatePct: sharePct(answers.length, answers.length + unanswered),
    satisfiedPct: sharePct(
      answers.filter((a) => a.isSatisfied).length,
      answers.length,
    ),
    averageRating:
      ratings.length === 0
        ? null
        : Math.round(
            (ratings.reduce((s, r) => s + r, 0) * 10) / ratings.length,
          ) / 10,
  };
}
