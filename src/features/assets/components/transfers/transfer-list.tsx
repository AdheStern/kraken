// src/features/assets/components/transfers/transfer-list.tsx
// Traspasos de activos con lo que viaja, de dónde a dónde y, a TI, «Recibir» los que están en tránsito
// (AGENTS.md §2.12).
"use client";

import { ArrowRight } from "lucide-react";
import { KrakenEmpty } from "@/components/brand/kraken-empty";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { receiveAssetTransfer } from "../../actions/receive-asset-transfer";
import type { TransferRow } from "../../types";
import { useAssetAction } from "../use-asset-action";

const WHEN = new Intl.DateTimeFormat("es-BO", {
  dateStyle: "medium",
  timeZone: "America/La_Paz",
});

type Props = { transfers: TransferRow[]; canOperate: boolean };

export function TransferList({ transfers, canOperate }: Props) {
  const { run, isPending, error } = useAssetAction();
  if (transfers.length === 0)
    return (
      <KrakenEmpty title="No hay traspasos de activos.">
        Envía equipos o piezas sueltas a otro almacén con «Nuevo traspaso».
      </KrakenEmpty>
    );
  return (
    <>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <ul className="kr-solid divide-y divide-border/60 rounded-xl">
        {transfers.map((t) => (
          <li
            key={t.id}
            className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm"
          >
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 font-medium">
                N.º {t.number} · {t.originName}
                <ArrowRight
                  className="size-3.5 text-muted-foreground"
                  aria-label="hacia"
                />
                {t.destinationName}
                <Badge variant="outline">
                  {t.status === "EN_TRANSITO" ? "En tránsito" : "Recibido"}
                </Badge>
              </p>
              <p className="truncate text-muted-foreground">
                {t.items.join(" · ")}
              </p>
              <p className="text-xs text-muted-foreground">
                Envió {t.sentByName} el {WHEN.format(new Date(t.sentAt))}
                {t.receivedAt &&
                  ` · recibido el ${WHEN.format(new Date(t.receivedAt))}`}
              </p>
            </div>
            {canOperate && t.status === "EN_TRANSITO" && (
              <Button
                size="sm"
                disabled={isPending}
                onClick={() =>
                  run(() => receiveAssetTransfer({ transferId: t.id }))
                }
              >
                Recibir
              </Button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
