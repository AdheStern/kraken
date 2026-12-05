// src/server/assets/assert-serial-free.ts
// Rechaza el alta de un equipo cuyo serial de fabricante ya tiene otro activo vigente (AGENTS.md §2.12).
import type { Tx } from "@/server/db";
import { AssetRuleError } from "./asset-errors";

// REGLA: un serial de fabricante es un solo equipo; volver a registrarlo duplicaría el activo (decisión 2026-12-05).
// Uno dado de baja no cuenta: su serial puede volver si el equipo regresa.
export async function assertSerialFree(
  tx: Tx,
  serial: string | null,
): Promise<void> {
  const value = serial?.trim();
  if (!value) return;
  const taken = await tx.asset.findFirst({
    where: {
      serial: { equals: value, mode: "insensitive" },
      status: { not: "BAJA" },
    },
    select: { tag: true },
  });
  if (taken)
    throw new AssetRuleError(
      "CONFLICT",
      `El serial ${value} ya está registrado como ${taken.tag}. Ábrelo desde Activos en vez de darlo de alta de nuevo.`,
    );
}
