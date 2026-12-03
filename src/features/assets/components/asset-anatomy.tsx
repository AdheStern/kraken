// src/features/assets/components/asset-anatomy.tsx
// Anatomía de un equipo: el chasis con cada ranura de su categoría como una casilla, ocupada por su pieza o
// libre (AGENTS.md §2.12). Se lee de un vistazo qué procesador, cuánta RAM y qué discos lleva; cada pieza
// abre su recorrido.
import {
  BatteryFull,
  Cpu,
  HardDrive,
  type LucideIcon,
  MemoryStick,
  Puzzle,
} from "lucide-react";
import Link from "next/link";
import type { AnatomySlot } from "../types";

const ICONS: Record<string, LucideIcon> = {
  CPU: Cpu,
  RAM: MemoryStick,
  DISCO: HardDrive,
  BATERIA: BatteryFull,
};

type Props = {
  tag: string;
  title: string;
  hostname: string | null;
  configuration: string;
  slots: AnatomySlot[];
};

export function AssetAnatomy({
  tag,
  title,
  hostname,
  configuration,
  slots,
}: Props) {
  const used = slots.filter((s) => s.piece).length;
  return (
    <figure
      className="grid gap-0"
      aria-label={`Piezas de ${tag}: ${used} de ${slots.length} ranuras ocupadas`}
    >
      <div className="mx-auto w-[86%] rounded-t-2xl border-4 border-b-0 border-foreground/15 bg-gradient-to-br from-primary/25 via-primary/10 to-transparent p-5">
        <p className="font-mono text-xs text-muted-foreground">{tag}</p>
        <p className="mt-1 text-lg font-semibold tracking-tight">
          {hostname ?? title}
        </p>
        <p className="text-sm text-muted-foreground">
          {configuration || "Sin piezas registradas"}
        </p>
      </div>
      <div className="rounded-xl border border-foreground/15 bg-muted/40 p-3 shadow-sm">
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {slots.map((slot) => (
            <SlotTile key={slot.key} slot={slot} />
          ))}
        </ul>
      </div>
      <figcaption className="mt-2 text-xs text-muted-foreground">
        {used} de {slots.length} ranuras ocupadas. Las punteadas están libres.
      </figcaption>
    </figure>
  );
}

function SlotTile({ slot }: { slot: AnatomySlot }) {
  const Icon = ICONS[slot.typeCode] ?? Puzzle;
  if (!slot.piece)
    return (
      <li className="flex items-center gap-2 rounded-lg border border-dashed border-foreground/20 px-3 py-2.5 text-muted-foreground">
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        <span className="text-xs">
          {slot.typeName} · <span className="italic">libre</span>
        </span>
      </li>
    );
  return (
    <li>
      <Link
        href={`/activos/piezas/${slot.piece.id}`}
        title="Ver por qué equipos pasó"
        className="kr-solid kr-lift flex items-center gap-2.5 rounded-lg px-3 py-2.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/12 text-primary">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block text-[11px] text-muted-foreground">
            {slot.typeName}
          </span>
          <span className="block truncate text-sm font-medium tabular-nums">
            {slot.piece.label}
          </span>
          {slot.piece.serial && (
            <span className="block truncate font-mono text-[11px] text-muted-foreground">
              S/N {slot.piece.serial}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}
