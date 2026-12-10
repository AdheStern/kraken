// src/features/dashboards/attention-text.ts
// Textos de las atenciones: «3 atenciones» y el globo de un día, «3 atenciones · 4 h 10 min el 3 dic 2026»
// (AGENTS.md §6, decisión 2026-12-10).
import { formatMinutes } from "@/lib/format-minutes";

const dayFormat = new Intl.DateTimeFormat("es-BO", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function countAttentions(attentions: number): string {
  const noun = attentions === 1 ? "atención" : "atenciones";
  return `${attentions.toLocaleString("es-BO")} ${noun}`;
}

export function describeAttentionDay(
  date: string,
  attentions: number,
  minutes: number,
): string {
  const day = dayFormat.format(new Date(`${date}T00:00:00Z`));
  return attentions === 0
    ? `Sin atenciones el ${day}`
    : `${countAttentions(attentions)} · ${formatMinutes(minutes)} el ${day}`;
}
