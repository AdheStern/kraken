// src/features/dashboards/components/week-ticket-chips.tsx
// Un día de un ingeniero en el calendario de la semana: las horas que registró y los tickets que trabajó como
// fichas «#N título» (hasta 3 y «+K más»); un ticket que el usuario no ve va sin número ni enlace (regla 7).
import Link from "next/link";
import { formatMinutes } from "@/lib/format-minutes";
import type { WeekTicketChip } from "../workload-types";

const VISIBLE_CHIPS = 3;
const CHIP =
  "block max-w-full truncate rounded-md border border-border/70 bg-background/60 px-1.5 py-0.5 text-[11px] leading-4";

export function WeekTicketChips({
  minutes,
  tickets,
}: {
  minutes: number;
  tickets: readonly WeekTicketChip[];
}) {
  if (tickets.length === 0)
    return <span className="text-xs text-muted-foreground">—</span>;
  const extra = tickets.length - VISIBLE_CHIPS;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-xs font-medium tabular-nums">
        {formatMinutes(minutes)}
      </span>
      <ul className="flex min-w-0 flex-col gap-1">
        {tickets.slice(0, VISIBLE_CHIPS).map(({ key, ticket }) => (
          <li key={key} className="min-w-0">
            {ticket ? (
              <Link
                href={`/tickets/${ticket.id}`}
                title={`#${ticket.number} ${ticket.title}`}
                className={`${CHIP} hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none`}
              >
                <span className="font-medium tabular-nums">
                  #{ticket.number}
                </span>{" "}
                {ticket.title}
              </Link>
            ) : (
              <span className={`${CHIP} text-muted-foreground`}>
                Ticket de otra área
              </span>
            )}
          </li>
        ))}
      </ul>
      {extra > 0 && (
        <span className="text-[11px] text-muted-foreground">+{extra} más</span>
      )}
    </div>
  );
}
