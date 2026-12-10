// src/features/dashboards/components/attention-activity-card.tsx
// Calendario de atenciones del último año, de un ingeniero o del equipo, con «Más atenciones en:» y sus cinco
// clientes (AGENTS.md §6, decisión 2026-12-10). Arma los textos en el servidor; sin montos (regla 12).
import { ActivityCard } from "@/components/activity-heatmap/activity-card";
import { toMonthMarks } from "@/domain/dashboards/activity-calendar";
import { formatMinutes } from "@/lib/format-minutes";
import { countAttentions, describeAttentionDay } from "../attention-text";
import type { AttentionActivity } from "../workload-types";

type Props = {
  title: string;
  activity: AttentionActivity;
  emptyText: string;
};

export function AttentionActivityCard({ title, activity, emptyText }: Props) {
  const { totalAttentions, totalMinutes, busiestDay } = activity;
  const figure =
    totalAttentions > 0
      ? `${countAttentions(totalAttentions)} en el último año · ${formatMinutes(totalMinutes)}`
      : "Sin atenciones en el último año";
  const summary = busiestDay
    ? `${title}: ${figure}. El día con más: ${describeAttentionDay(busiestDay.date, busiestDay.attentions, busiestDay.minutes)}.`
    : `${title}: ${emptyText}`;
  return (
    <ActivityCard
      title={title}
      figure={figure}
      summary={summary}
      weeks={activity.weeks.map((week) =>
        week.map((day) => ({
          date: day.date,
          level: day.level,
          tip: day.isFuture
            ? null
            : describeAttentionDay(day.date, day.attentions, day.minutes),
        })),
      )}
      marks={toMonthMarks(activity.weeks)}
      rankingLabel="Más atenciones en:"
      ranking={activity.topCustomers.map((c) => ({
        id: c.key,
        name: c.label,
        detail: countAttentions(c.count),
      }))}
    />
  );
}
