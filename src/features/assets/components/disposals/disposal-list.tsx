// src/features/assets/components/disposals/disposal-list.tsx
// Bajas de activos: el equipo, el motivo, quién la pidió y, a Administración, aprobar o rechazar con motivo
// (AGENTS.md §2.12, decisión 2026-12-03).
import Link from "next/link";
import { KrakenEmpty } from "@/components/brand/kraken-empty";
import { Badge } from "@/components/ui/badge";
import type { DisposalRow } from "../../types";
import { DisposalDecision } from "./disposal-decision";

const STATUS: Record<DisposalRow["status"], string> = {
  PENDIENTE: "Por aprobar",
  APROBADA: "Dado de baja",
  RECHAZADA: "Rechazada",
};

const WHEN = new Intl.DateTimeFormat("es-BO", {
  dateStyle: "medium",
  timeZone: "America/La_Paz",
});

export function DisposalList({ disposals }: { disposals: DisposalRow[] }) {
  if (disposals.length === 0)
    return (
      <KrakenEmpty title="No hay bajas de activos.">
        TI pide la baja desde la ficha de un equipo que está en un almacén.
      </KrakenEmpty>
    );
  return (
    <ul className="kr-solid divide-y divide-border/60 rounded-xl">
      {disposals.map((d) => (
        <li
          key={d.id}
          className="grid gap-3 px-4 py-3 text-sm md:grid-cols-[1fr_18rem]"
        >
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2">
              <Link
                href={`/activos/${d.assetId}`}
                className="font-medium underline-offset-4 hover:underline"
              >
                N.º {d.number} · {d.assetLabel}
              </Link>
              <Badge
                variant={d.status === "RECHAZADA" ? "destructive" : "outline"}
              >
                {STATUS[d.status]}
              </Badge>
            </p>
            <p className="mt-1">«{d.reason}»</p>
            <p className="text-xs text-muted-foreground">
              Pidió {d.requestedByName} el{" "}
              {WHEN.format(new Date(d.requestedAt))}
              {d.decidedByName && ` · decidió ${d.decidedByName}`}
              {d.decisionComment && `: «${d.decisionComment}»`}
            </p>
          </div>
          {d.canDecide && <DisposalDecision disposalId={d.id} />}
        </li>
      ))}
    </ul>
  );
}
