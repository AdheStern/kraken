// src/features/assets/components/requests/asset-request-list.tsx
// Solicitudes de activos con su estado, quién pidió, para quién, qué y por qué, y las acciones que le tocan a quien
// mira (AGENTS.md §2.12).
import { KrakenEmpty } from "@/components/brand/kraken-empty";
import { Badge } from "@/components/ui/badge";
import type { AssetRequestRow, RequestOptions } from "../../types";
import { RequestActions } from "./request-actions";

const STATUS: Record<AssetRequestRow["status"], string> = {
  PENDIENTE: "Pendiente",
  APROBADA: "Aprobada",
  RECHAZADA: "Rechazada",
  RETIRADA: "Retirada",
  ATENDIDA: "Atendida",
};

const KIND: Record<AssetRequestRow["kind"], string> = {
  NUEVO: "Equipo nuevo",
  REEMPLAZO: "Reemplazo",
  DEVOLUCION: "Devolución",
};

const WHEN = new Intl.DateTimeFormat("es-BO", {
  dateStyle: "medium",
  timeZone: "America/La_Paz",
});

type Props = { requests: AssetRequestRow[]; options: RequestOptions };

export function AssetRequestList({ requests, options }: Props) {
  if (requests.length === 0)
    return (
      <KrakenEmpty title="No hay solicitudes de activos.">
        Pide un equipo, un reemplazo o una devolución con «Nueva solicitud».
      </KrakenEmpty>
    );
  return (
    <ul className="kr-solid divide-y divide-border/60 rounded-xl">
      {requests.map((r) => (
        <li
          key={r.id}
          className="grid gap-3 px-4 py-3 text-sm md:grid-cols-[1fr_20rem]"
        >
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2">
              <span className="font-medium">
                N.º {r.number} · {KIND[r.kind]} · {r.what}
              </span>
              <Badge
                variant={r.status === "RECHAZADA" ? "destructive" : "outline"}
              >
                {STATUS[r.status]}
              </Badge>
            </p>
            <p className="text-muted-foreground">
              Para {r.beneficiaryName}
              {r.requesterName !== r.beneficiaryName &&
                ` · pidió ${r.requesterName}`}{" "}
              · {WHEN.format(new Date(r.createdAt))}
            </p>
            <p className="mt-1">«{r.reason}»</p>
            {r.decisionComment && (
              <p className="text-muted-foreground">
                Respuesta: «{r.decisionComment}»
              </p>
            )}
          </div>
          <RequestActions request={r} options={options} />
        </li>
      ))}
    </ul>
  );
}
