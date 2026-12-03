// src/features/assets/components/workshop/workshop-zone.tsx
// Un lugar de la mesa de taller (un equipo o la bandeja de un almacén): recibe piezas arrastradas o elegidas,
// cuenta cada ranura y muestra la configuración antes y después (AGENTS.md §2.12).
"use client";

import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toConfigurationSummary } from "@/domain/assets/to-configuration-summary";
import type { WorkshopLocation } from "@/domain/assets/validate-workshop-operation";
import { cn } from "@/lib/utils";
import type { BoardAsset } from "../../types";
import { PieceChip } from "./piece-chip";
import type { WorkshopBoardState } from "./use-workshop-board";

type Props = {
  place: WorkshopLocation;
  title: string;
  subtitle: string;
  asset?: BoardAsset;
  state: WorkshopBoardState;
};

export function WorkshopZone({ place, title, subtitle, asset, state }: Props) {
  const [isOver, setIsOver] = useState(false);
  const here = state.at(place);
  const selected = state.pieces.find((p) => p.id === state.selectedId);
  const canReceive =
    selected &&
    !(selected.at.kind === place.kind && selected.at.id === place.id);
  const before = asset ? toConfigurationSummary(asset.pieces) : "";
  const after = asset ? toConfigurationSummary(here) : "";
  return (
    <section
      aria-label={title}
      onDragOver={(e) => {
        e.preventDefault();
        setIsOver(true);
      }}
      onDragLeave={() => setIsOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsOver(false);
        const id = e.dataTransfer.getData("text/plain");
        if (id) state.moveTo(id, place);
      }}
      className={cn(
        "kr-surface grid content-start gap-3 rounded-xl p-4 transition-shadow",
        isOver && "ring-2 ring-primary",
      )}
    >
      <header className="min-w-0">
        <p className="truncate font-mono text-xs text-muted-foreground">
          {subtitle}
        </p>
        <h2 className="truncate font-semibold">{title}</h2>
        {asset && (
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span>{before || "Sin piezas"}</span>
            {after !== before && (
              <>
                <ArrowRight
                  className="size-3 text-warning"
                  aria-label="queda"
                />
                <span className="font-medium text-foreground">
                  {after || "Sin piezas"}
                </span>
              </>
            )}
          </p>
        )}
      </header>
      {asset && (
        <ul className="flex flex-wrap gap-1.5 text-[11px]" aria-label="Ranuras">
          {asset.slots.map((slot) => {
            const used = here.filter(
              (p) => p.typeCode === slot.typeCode,
            ).length;
            return (
              <li
                key={slot.typeCode}
                className={cn(
                  "rounded-full border px-2 py-0.5 tabular-nums",
                  used > slot.maxCount
                    ? "border-destructive text-destructive"
                    : "border-border text-muted-foreground",
                )}
              >
                {slot.typeName} {used}/{slot.maxCount}
              </li>
            );
          })}
        </ul>
      )}
      <div className="grid gap-1.5">
        {here.map((piece) => (
          <PieceChip
            key={piece.id}
            piece={piece}
            isSelected={state.selectedId === piece.id}
            onSelect={() => state.select(piece.id)}
          />
        ))}
        {here.length === 0 && (
          <p className="py-3 text-center text-xs text-muted-foreground">
            Arrastra piezas aquí
          </p>
        )}
      </div>
      {canReceive && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => state.moveTo(selected.id, place)}
        >
          Mover {selected.typeName} {selected.value} aquí
        </Button>
      )}
    </section>
  );
}
