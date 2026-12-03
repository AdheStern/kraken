// src/server/assets/allocate-asset-tag.ts
// Asigna la siguiente etiqueta DIMA de un activo, DIMA-nnnnn, dentro de la transacción del alta (AGENTS.md §2.12).
import type { Tx } from "@/server/db";

// REGLA: correlativo único con bloqueo de fila, nunca MAX()+1 ni reutilizado (§2.12, decisión 2026-12-03).
// POR QUÉ: el upsert bloquea la fila como SELECT … FOR UPDATE y crea la primera sin carrera entre dos altas.
export async function allocateAssetTag(tx: Tx): Promise<string> {
  const rows = await tx.$queryRaw<{ ultimo_numero: number }[]>`
    INSERT INTO activos.correlativo_etiqueta (id, ultimo_numero)
    VALUES (1, 1)
    ON CONFLICT (id)
    DO UPDATE SET ultimo_numero = activos.correlativo_etiqueta.ultimo_numero + 1
    RETURNING ultimo_numero`;
  const allocated = rows[0]?.ultimo_numero;
  if (allocated === undefined)
    throw new Error("activos.correlativo_etiqueta no devolvió un correlativo");
  return toAssetTag(allocated);
}

// POR QUÉ: sin la ciudad, porque un equipo cambia de ciudad y su etiqueta no; cinco dígitos con ceros.
export function toAssetTag(number: number): string {
  return `DIMA-${String(number).padStart(5, "0")}`;
}
