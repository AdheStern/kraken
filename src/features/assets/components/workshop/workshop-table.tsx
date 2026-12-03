// src/features/assets/components/workshop/workshop-table.tsx
// Mesa de taller: dos equipos lado a lado y la bandeja de un almacén; las piezas se arrastran o se eligen y se
// mueven, con la validación en vivo y la lista de movimientos antes de guardar todo en una operación (§2.12).
"use client";

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { RequiredMark } from "@/components/forms/required-mark";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitWorkshopOperation } from "../../actions/submit-workshop-operation";
import type { WorkshopBoard } from "../../types";
import { useAssetAction } from "../use-asset-action";
import { useWorkshopBoard } from "./use-workshop-board";
import { WorkshopChanges } from "./workshop-changes";
import { WorkshopZone } from "./workshop-zone";

export function WorkshopTable({ board }: { board: WorkshopBoard }) {
  const state = useWorkshopBoard(board);
  const [reason, setReason] = useState("");
  const { run, isPending, error } = useAssetAction();
  const placeName = (kind: string, id: string) =>
    kind === "ASSET"
      ? (board.assets.find((a) => a.id === id)?.tag ?? "equipo")
      : (board.warehouseOptions.find((w) => w.id === id)?.label ?? "almacén");

  async function save() {
    if (
      await run(() => submitWorkshopOperation({ reason, moves: state.moves }))
    ) {
      setReason("");
    }
  }

  return (
    <div className="grid gap-5">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {board.assets.map((asset) => (
          <WorkshopZone
            key={asset.id}
            place={{ kind: "ASSET", id: asset.id }}
            title={asset.title}
            subtitle={`${asset.tag} · ${asset.holder}`}
            asset={asset}
            state={state}
          />
        ))}
        {board.tray && (
          <WorkshopZone
            place={{ kind: "WAREHOUSE", id: board.tray.warehouseId }}
            title="Piezas sueltas"
            subtitle={placeName("WAREHOUSE", board.tray.warehouseId)}
            state={state}
          />
        )}
      </div>
      <section
        className="kr-surface grid gap-3 rounded-xl p-4"
        aria-labelledby="cambios"
      >
        <WorkshopChanges state={state} placeName={placeName} />
        {state.errors.map((message) => (
          <p
            key={message}
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {message}
          </p>
        ))}
        <Label className="grid gap-1.5 text-[13px] font-normal text-muted-foreground">
          <span>
            Motivo
            <RequiredMark />
          </span>
          <Textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Más memoria para…"
          />
        </Label>
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <Button
          className="w-fit justify-self-end"
          onClick={save}
          disabled={
            isPending ||
            state.moves.length === 0 ||
            state.errors.length > 0 ||
            reason.trim().length < 3
          }
        >
          {isPending && (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          )}
          Guardar cambio de piezas
        </Button>
      </section>
    </div>
  );
}
