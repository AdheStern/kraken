// src/features/assets/components/workshop/piece-chip.tsx
// Una pieza en la mesa de taller: se arrastra con el mouse o se toca para elegirla y luego su destino (tablet y
// teclado). Si ya cambió de lugar, se marca como movida (AGENTS.md §2.12).
"use client";

import {
  BatteryFull,
  Cpu,
  HardDrive,
  type LucideIcon,
  MemoryStick,
  Puzzle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Placed } from "./use-workshop-board";

const ICONS: Record<string, LucideIcon> = {
  CPU: Cpu,
  RAM: MemoryStick,
  DISCO: HardDrive,
  BATERIA: BatteryFull,
};

type Props = { piece: Placed; isSelected: boolean; onSelect: () => void };

export function PieceChip({ piece, isSelected, onSelect }: Props) {
  const Icon = ICONS[piece.typeCode] ?? Puzzle;
  const moved =
    piece.home.id !== piece.at.id || piece.home.kind !== piece.at.kind;
  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", piece.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={onSelect}
      aria-pressed={isSelected}
      title={piece.serial ? `S/N ${piece.serial}` : undefined}
      className={cn(
        "kr-solid flex w-full cursor-grab items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-[box-shadow,transform] active:cursor-grabbing",
        isSelected && "ring-2 ring-primary",
        moved && "outline-2 outline-warning outline-dashed",
      )}
    >
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/12 text-primary">
        <Icon className="size-3.5" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-[11px] text-muted-foreground">
          {piece.typeName}
          {moved && " · movida"}
        </span>
        <span className="block truncate font-medium tabular-nums">
          {piece.value}
        </span>
      </span>
    </button>
  );
}
