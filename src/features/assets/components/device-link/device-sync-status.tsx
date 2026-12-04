// src/features/assets/components/device-link/device-sync-status.tsx
// Última pasada de la sincronización con Intune y Entra: cuándo, cuántos enlazó, actualizó y dejó sin enlazar, y
// su error si falló (AGENTS.md §2.12).
import type { DeviceSyncView } from "../../unlinked-device-types";

const WHEN = new Intl.DateTimeFormat("es-BO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/La_Paz",
});

export function DeviceSyncStatus({ sync }: { sync: DeviceSyncView }) {
  const counts: [string, number][] = [
    ["Enlazados", sync.linked],
    ["Fichas actualizadas", sync.updated],
    ["Sin enlazar", sync.unlinked],
  ];
  return (
    <section
      aria-label="Última sincronización"
      className="kr-surface grid gap-3 rounded-xl p-4 text-sm"
    >
      <p>
        <span className="text-muted-foreground">Última sincronización: </span>
        {WHEN.format(new Date(sync.startedAt))}
        {!sync.isFinished && !sync.error && " · en curso"}
      </p>
      <dl className="flex flex-wrap gap-x-6 gap-y-1">
        {counts.map(([label, value]) => (
          <div key={label} className="flex gap-1.5">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {sync.error && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 px-3 py-2 text-destructive"
        >
          Falló: {sync.error.replace(/\.$/, "")}. La ficha de los equipos quedó
          como estaba; se reintenta en la próxima pasada.
        </p>
      )}
    </section>
  );
}
