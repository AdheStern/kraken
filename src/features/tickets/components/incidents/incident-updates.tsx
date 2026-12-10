// src/features/tickets/components/incidents/incident-updates.tsx
// Línea de tiempo de las actualizaciones públicas del incidente mayor, la más reciente arriba, y el formulario para
// publicar una nueva a quien lo gestiona (AGENTS.md §2.6, §2.11).
import type { MajorIncidentDetail } from "../../incident-types";
import { formatDateTime } from "../ticket-dates";
import { PostIncidentUpdateForm } from "./post-incident-update-form";

export function IncidentUpdates({
  incident,
}: {
  incident: MajorIncidentDetail;
}) {
  return (
    <section className="flex flex-col gap-3" aria-labelledby="incident-updates">
      <h2 id="incident-updates" className="text-lg font-semibold">
        Actualizaciones
      </h2>
      {incident.canManage && (
        <PostIncidentUpdateForm incidentId={incident.id} />
      )}
      {incident.updates.length === 0 ? (
        <p className="kr-surface rounded-xl px-4 py-6 text-center text-sm text-muted-foreground">
          {incident.canManage
            ? "Aún no publicaste ninguna. Cuenta a los clientes qué pasa y cuándo esperas resolverlo."
            : "Aún no hay actualizaciones."}
        </p>
      ) : (
        <ol className="kr-surface flex flex-col gap-4 rounded-xl p-4">
          {incident.updates.map((u) => (
            <li
              key={u.id}
              className="border-l-2 border-primary/40 pl-3 text-sm"
            >
              <p className="text-xs text-muted-foreground">
                {u.authorName} · {formatDateTime(u.createdAt)}
              </p>
              <p className="whitespace-pre-line">{u.body}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
