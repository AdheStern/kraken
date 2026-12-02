// src/server/assets/allocate-asset-tag.ts
// Asigna la siguiente etiqueta DIMA de un activo, ACT-{ciudad}-{nnnnn}, dentro de la transacción del alta.
import type { Tx } from "@/server/db";

// REGLA: correlativo con bloqueo de fila sobre activos.numerador, nunca MAX()+1 ni reutilizado (AGENTS.md §2.12).
// POR QUÉ: el upsert bloquea la fila como SELECT … FOR UPDATE y crea la del primer activo de la ciudad sin carrera.
export async function allocateAssetTag(
  tx: Tx,
  city: { id: string; code: string },
): Promise<string> {
  const rows = await tx.$queryRaw<{ ultimo_numero: number }[]>`
    INSERT INTO activos.numerador (ciudad_id, ultimo_numero)
    VALUES (${city.id}::uuid, 1)
    ON CONFLICT (ciudad_id)
    DO UPDATE SET ultimo_numero = activos.numerador.ultimo_numero + 1
    RETURNING ultimo_numero`;
  const allocated = rows[0]?.ultimo_numero;
  if (allocated === undefined)
    throw new Error("activos.numerador no devolvió un correlativo");
  return toAssetTag(city.code, allocated);
}

// [CONFIRMAR] formato de la etiqueta (§2.12): cinco dígitos con ceros a la izquierda.
export function toAssetTag(cityCode: string, number: number): string {
  return `ACT-${cityCode}-${String(number).padStart(5, "0")}`;
}
