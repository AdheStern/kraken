// src/features/assets/components/piece-icons.ts
// Ícono de cada tipo de pieza (AGENTS.md §2.12); lo comparten la anatomía y la mesa de taller.
import {
  BatteryFull,
  CircuitBoard,
  Cpu,
  HardDrive,
  type LucideIcon,
  MemoryStick,
  Plug,
  Puzzle,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  CPU: Cpu,
  RAM: MemoryStick,
  DISCO: HardDrive,
  GPU: CircuitBoard,
  BATERIA: BatteryFull,
  CARGADOR: Plug,
};

export function pieceIcon(typeCode: string): LucideIcon {
  return ICONS[typeCode] ?? Puzzle;
}
