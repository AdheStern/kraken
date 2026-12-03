// src/features/assets/components/requests/request-actions.tsx
// Lo que el usuario puede hacer con una solicitud de activo: aprobar o rechazar con motivo, retirarla, o (TI)
// atenderla eligiendo el equipo o el almacén y rechazar la que no puede atender (AGENTS.md §2.12).
"use client";

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { decideAssetRequest } from "../../actions/decide-asset-request";
import { fulfillAssetRequest } from "../../actions/fulfill-asset-request";
import { withdrawAssetRequest } from "../../actions/withdraw-asset-request";
import type { AssetRequestRow, RequestOptions } from "../../types";
import { useAssetAction } from "../use-asset-action";

type Props = { request: AssetRequestRow; options: RequestOptions };

export function RequestActions({ request, options }: Props) {
  const [comment, setComment] = useState("");
  const [target, setTarget] = useState<string | null>(null);
  const { run, isPending, error } = useAssetAction();
  const decide = (approve: boolean) =>
    run(() => decideAssetRequest({ requestId: request.id, approve, comment }));
  const isReturn = request.kind === "DEVOLUCION";
  const choices = isReturn
    ? options.warehouses
    : options.stock.filter(
        (s) => !request.categoryId || s.categoryId === request.categoryId,
      );
  if (!request.canDecide && !request.canWithdraw && !request.canFulfill)
    return null;
  return (
    <div className="grid gap-2">
      {(request.canDecide || request.canFulfill) && (
        <Input
          aria-label="Motivo del rechazo"
          placeholder="Motivo, si la rechazas"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      )}
      {request.canFulfill && (
        <OptionSelect
          aria-label={
            isReturn ? "Almacén al que vuelve" : "Equipo que se entrega"
          }
          value={target}
          options={choices}
          onValueChange={setTarget}
          placeholder={
            isReturn
              ? "Almacén al que vuelve"
              : choices.length === 0
                ? "No hay equipos de ese tipo en almacén"
                : "Equipo que se entrega"
          }
        />
      )}
      <div className="flex flex-wrap gap-2">
        {request.canDecide && (
          <Button size="sm" onClick={() => decide(true)} disabled={isPending}>
            Aprobar
          </Button>
        )}
        {request.canFulfill && (
          <Button
            size="sm"
            disabled={isPending || !target}
            onClick={() =>
              run(() =>
                fulfillAssetRequest({
                  requestId: request.id,
                  assetId: isReturn ? null : target,
                  warehouseId: isReturn ? target : null,
                }),
              )
            }
          >
            {isReturn ? "Registrar devolución" : "Entregar"}
          </Button>
        )}
        {(request.canDecide || request.canFulfill) && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => decide(false)}
            disabled={isPending || comment.trim().length < 3}
          >
            Rechazar
          </Button>
        )}
        {request.canWithdraw && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              run(() => withdrawAssetRequest({ requestId: request.id }))
            }
            disabled={isPending}
          >
            Retirar
          </Button>
        )}
        {isPending && (
          <LoaderCircle
            className="size-4 animate-spin self-center"
            aria-label="Guardando"
          />
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
