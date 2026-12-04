// src/features/dashboards/components/assets-board.tsx
// Tablero de activos (AGENTS.md §2.12, §6): cifras del parque, lo que pide atención (fuera de dominio, sin cifrar,
// sin cumplir políticas, antivirus con problemas, sin conectarse, garantías, recepciones y solicitudes pendientes) y conteos por tipo, ciudad,
// antigüedad y origen de la ficha de TI.
import type { FleetSummary } from "@/domain/dashboards/asset-fleet";
import { CountBars } from "./count-bars";
import { KpiTile } from "./kpi-tile";

const UNIT: [string, string] = ["equipo", "equipos"];

export function AssetsBoard({ board }: { board: FleetSummary }) {
  const n = (value: number) => value.toLocaleString("es-BO");
  return (
    <div className="grid gap-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiTile label="Equipos en uso o en almacén" value={n(board.total)} />
        <KpiTile label="Asignados a personas" value={n(board.assigned)} />
        <KpiTile label="En almacén" value={n(board.inStock)} />
        <KpiTile
          label="En tránsito o reparación"
          value={n(board.inTransitOrRepair)}
        />
      </div>
      <section
        aria-label="Lo que pide atención"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        <KpiTile
          label="Fuera de dominio"
          value={n(board.outOfDomain)}
          hint="Equipos con ficha de TI que no están en el dominio."
        />
        <KpiTile
          label="Disco sin cifrar"
          value={n(board.unencrypted)}
          hint="Equipos con ficha de TI marcados sin cifrar."
        />
        <KpiTile
          label="No cumplen políticas"
          value={n(board.nonCompliant)}
          hint="Según Intune; solo equipos enlazados."
        />
        <KpiTile
          label="Antivirus con problemas"
          value={n(board.antivirusIssues)}
          hint="Defender apagado, con una amenaza o atrasado, según Intune."
        />
        <KpiTile
          label="Sin conectarse en 30 días"
          value={n(board.staleDevices)}
          hint="Última conexión que reportó Intune o Entra."
        />
        <KpiTile
          label="Garantía vencida o por vencer"
          value={`${n(board.warrantyExpired)} · ${n(board.warrantyEndingSoon)}`}
          hint="Vencidas · vencen en los próximos 90 días."
        />
        <KpiTile
          label="Recepciones sin confirmar"
          value={n(board.receiptsPending)}
          hint="Equipos entregados que la persona aún no confirmó."
        />
        <KpiTile
          label="Solicitudes pendientes"
          value={n(board.pendingRequests)}
          hint={
            board.oldestRequestDays === null
              ? "Ninguna espera decisión."
              : `La más antigua espera ${board.oldestRequestDays} ${board.oldestRequestDays === 1 ? "día" : "días"}.`
          }
        />
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <CountBars
          title="Por tipo de equipo"
          counts={board.byCategory}
          unit={UNIT}
        />
        <CountBars title="Por ciudad" counts={board.byCity} unit={UNIT} />
        <CountBars
          title="Antigüedad desde la compra"
          counts={board.age}
          unit={UNIT}
        />
        <CountBars
          title="Origen de la ficha"
          counts={board.byProfileSource}
          unit={UNIT}
        />
      </div>
    </div>
  );
}
