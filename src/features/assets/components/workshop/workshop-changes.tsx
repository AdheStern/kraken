// src/features/assets/components/workshop/workshop-changes.tsx
// Lista de piezas que cambian de lugar en la mesa de taller, de dónde salen y a dónde van, con «Deshacer todo»
// (AGENTS.md §2.12).
"use client";

import { ArrowRight, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { WorkshopBoardState } from "./use-workshop-board";

type Props = {
  state: WorkshopBoardState;
  placeName: (kind: string, id: string) => string;
};

export function WorkshopChanges({ state, placeName }: Props) {
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h2 id="cambios" className="text-sm font-medium">
          Cambios ({state.moves.length})
        </h2>
        <Button
          size="sm"
          variant="ghost"
          onClick={state.reset}
          disabled={state.moves.length === 0}
        >
          <RotateCcw aria-hidden="true" />
          Deshacer todo
        </Button>
      </div>
      {state.moves.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Arrastra una pieza a otro equipo o a la bandeja para empezar.
        </p>
      ) : (
        <ul className="grid gap-1.5 text-sm">
          {state.pieces
            .filter((p) => state.moves.some((m) => m.componentId === p.id))
            .map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2">
                <span className="font-medium">
                  {p.typeName} {p.value}
                </span>
                <span className="text-muted-foreground">
                  {placeName(p.home.kind, p.home.id)}
                </span>
                <ArrowRight
                  className="size-3.5 text-warning"
                  aria-label="pasa a"
                />
                <span>{placeName(p.at.kind, p.at.id)}</span>
              </li>
            ))}
        </ul>
      )}
    </>
  );
}
