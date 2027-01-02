// src/features/dashboards/components/weekly-load-table.tsx
// Calendario de la semana: una fila por ingeniero y una columna por día de lunes a domingo con los tickets que
// trabajó y sus horas, el total y su trabajo abierto; hoy se marca y el nombre abre su detalle (AGENTS.md §6,
// decisión 2026-12-10). Solo lectura y sin montos (regla 12).
import Link from "next/link";
import { formatMinutes } from "@/lib/format-minutes";
import { cn } from "@/lib/utils";
import type { WeeklyLoad, WeeklyLoadRow } from "../workload-types";
import { WeekTicketChips } from "./week-ticket-chips";

const dayHead = new Intl.DateTimeFormat("es-BO", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const TODAY = "bg-primary/[0.04]";

export function WeeklyLoadTable({
  load,
  query,
}: {
  load: WeeklyLoad;
  query: string;
}) {
  if (load.rows.length === 0)
    return (
      <p className="kr-solid rounded-xl p-6 text-sm text-muted-foreground">
        No hay ingenieros en tu alcance. Quita el filtro de área o pide al
        administrador del sistema que asigne el rol Ingeniero con su área.
      </p>
    );
  // TRAMPA: sin «relative», los textos sr-only (absolutos) se salen del scroll de la tabla y ensanchan la página.
  return (
    <div className="kr-solid relative overflow-x-auto rounded-xl">
      <table className="w-full min-w-[68rem] table-fixed text-sm">
        <caption className="sr-only">
          Tickets trabajados por día y trabajo abierto de cada ingeniero
        </caption>
        <thead className="border-b border-border/60 text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="w-40 px-3 py-2 text-left font-medium">
              Ingeniero
            </th>
            {load.days.map((date) => (
              <th
                key={date}
                scope="col"
                aria-current={date === load.today ? "date" : undefined}
                className={cn(
                  "px-2 py-2 text-left font-medium capitalize",
                  date === load.today && cn(TODAY, "text-foreground"),
                )}
              >
                {dayHead.format(new Date(`${date}T00:00:00Z`))}
                {date === load.today && <span className="sr-only"> (hoy)</span>}
              </th>
            ))}
            <th scope="col" className="w-20 px-2 py-2 text-right font-medium">
              Semana
            </th>
            <th scope="col" className="w-20 px-2 py-2 text-right font-medium">
              Tickets abiertos
            </th>
            <th scope="col" className="w-24 px-3 py-2 text-right font-medium">
              Subtareas abiertas
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {load.rows.map((row) => (
            <LoadRow
              key={row.userId}
              row={row}
              today={load.today}
              query={query}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LoadRow({
  row,
  today,
  query,
}: {
  row: WeeklyLoadRow;
  today: string;
  query: string;
}) {
  return (
    <tr className="align-top">
      <th scope="row" className="px-3 py-2 text-left font-medium">
        <Link
          href={`/tableros/ingenieros/${row.userId}${query ? `?${query}` : ""}`}
          className="hover:underline focus-visible:underline focus-visible:outline-none"
        >
          {row.name}
        </Link>
      </th>
      {row.days.map((day) => (
        <td
          key={day.date}
          className={cn("px-2 py-2", day.date === today && TODAY)}
        >
          <WeekTicketChips minutes={day.minutes} tickets={day.tickets} />
        </td>
      ))}
      <td className="px-2 py-2 text-right font-medium tabular-nums">
        {formatMinutes(row.weekMinutes)}
      </td>
      <td className="px-2 py-2 text-right tabular-nums">
        {row.openOwnedTickets}
      </td>
      <td className="px-3 py-2 text-right tabular-nums">{row.openSubtasks}</td>
    </tr>
  );
}
