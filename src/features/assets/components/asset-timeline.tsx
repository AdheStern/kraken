// src/features/assets/components/asset-timeline.tsx
// Línea de tiempo de un equipo como la red del riel: cada evento es un nodo hueco sobre un trazo vertical, con
// lo que pasó, cuándo, quién y por qué (AGENTS.md §2.12, DESIGN.md «La red viva»).
import { FileDown } from "lucide-react";
import type { TimelineEvent } from "../types";

const WHEN = new Intl.DateTimeFormat("es-BO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/La_Paz",
});

// Las piezas que entran o salen se distinguen del resto: son la historia del intercambio.
const PIECE_KINDS = new Set(["INSTALACION", "RETIRO"]);

export function AssetTimeline({ events }: { events: TimelineEvent[] }) {
  return (
    <section className="kr-surface rounded-xl p-4" aria-labelledby="historial">
      <h2 id="historial" className="mb-4 text-sm font-medium">
        Historial
      </h2>
      {events.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Sin movimientos todavía.
        </p>
      ) : (
        <ol className="relative grid gap-5 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-0.5 before:bg-primary/25">
          {events.map((event) => (
            <li key={event.id} className="relative grid gap-0.5 pl-6 text-sm">
              <span
                aria-hidden="true"
                className={`absolute top-1.5 left-0 size-3 rounded-full border-2 bg-background ${
                  PIECE_KINDS.has(event.kind)
                    ? "border-warning"
                    : "border-primary"
                }`}
              />
              <p className="font-medium">{event.title}</p>
              {event.detail && (
                <p className="text-muted-foreground">{event.detail}</p>
              )}
              <p className="text-xs text-muted-foreground">
                <time dateTime={event.at}>
                  {WHEN.format(new Date(event.at))}
                </time>{" "}
                · {event.actorName}
                {event.reason && ` · «${event.reason}»`}
              </p>
              {event.kind === "ASIGNACION" && (
                <a
                  href={`/api/assets/handover/${event.operationId}.pdf`}
                  className="flex w-fit items-center gap-1 text-xs text-primary underline-offset-4 hover:underline"
                >
                  <FileDown className="size-3.5" aria-hidden="true" />
                  Acta de entrega (PDF)
                </a>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
