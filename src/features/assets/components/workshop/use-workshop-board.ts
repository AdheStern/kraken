// src/features/assets/components/workshop/use-workshop-board.ts
// Estado de la mesa de taller: dónde queda cada pieza, los movimientos frente a la foto inicial y la validación
// en vivo con la misma función que usa el servidor (AGENTS.md §2.12, validateWorkshopOperation).
"use client";

import { useState } from "react";
import { pieceTypeRank } from "@/domain/assets/piece-type-rank";
import {
  validateWorkshopOperation,
  type WorkshopLocation,
} from "@/domain/assets/validate-workshop-operation";
import type { BoardPiece, WorkshopBoard } from "../../types";

export type Placed = BoardPiece & {
  home: WorkshopLocation;
  at: WorkshopLocation;
};

const same = (a: WorkshopLocation, b: WorkshopLocation) =>
  a.kind === b.kind && a.id === b.id;

function initialPieces(board: WorkshopBoard): Placed[] {
  const inAssets = board.assets.flatMap((asset) =>
    asset.pieces.map((p) => {
      const home: WorkshopLocation = { kind: "ASSET", id: asset.id };
      return { ...p, home, at: home };
    }),
  );
  const tray = board.tray;
  const loose = tray
    ? tray.pieces.map((p) => {
        const home: WorkshopLocation = {
          kind: "WAREHOUSE",
          id: tray.warehouseId,
        };
        return { ...p, home, at: home };
      })
    : [];
  return [...inAssets, ...loose];
}

export function useWorkshopBoard(board: WorkshopBoard) {
  const [pieces, setPieces] = useState<Placed[]>(() => initialPieces(board));
  const [selectedId, setSelectedId] = useState<string | null>(null);

  function moveTo(pieceId: string, to: WorkshopLocation) {
    setPieces((all) =>
      all.map((p) => (p.id === pieceId ? { ...p, at: to } : p)),
    );
    setSelectedId(null);
  }

  const moves = pieces
    .filter((p) => !same(p.home, p.at))
    .map((p) => ({ componentId: p.id, from: p.home, to: p.at }));
  const validation =
    moves.length === 0
      ? null
      : validateWorkshopOperation({
          assets: board.assets.map((a) => ({
            id: a.id,
            tag: a.tag,
            isDisposed: false,
            slots: Object.fromEntries(
              a.slots.map((s) => [s.typeCode, s.maxCount]),
            ),
          })),
          components: pieces.map((p) => ({
            id: p.id,
            label: `${p.typeName} ${p.value}`,
            typeCode: p.typeCode,
            typeName: p.typeName,
            location: p.home,
          })),
          moves,
        });

  return {
    pieces,
    at: (place: WorkshopLocation) =>
      pieces
        .filter((p) => same(p.at, place))
        .sort((a, b) => pieceTypeRank(a.typeCode) - pieceTypeRank(b.typeCode)),
    selectedId,
    select: (id: string | null) =>
      setSelectedId((cur) => (cur === id ? null : id)),
    moveTo,
    reset: () => setPieces(initialPieces(board)),
    moves,
    errors: validation && !validation.ok ? validation.errors : [],
  };
}

export type WorkshopBoardState = ReturnType<typeof useWorkshopBoard>;
