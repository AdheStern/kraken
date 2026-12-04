// src/server/assets/allocate-asset-tag.ts
// Asigna la siguiente etiqueta DIMA de un activo, DIMA-nnnnn, dentro de la transacción del alta (AGENTS.md §2.12).
import type { Tx } from "@/server/db";
import { isAssetTagTaken } from "./is-asset-tag-taken";

// REGLA: correlativo único con bloqueo de fila, nunca MAX()+1 ni reutilizado (§2.12, decisión 2026-12-03).
// POR QUÉ: TI puede poner a mano una etiqueta más alta que el correlativo (la física de un equipo); el correlativo
// la salta en vez de chocar con ella.
export async function allocateAssetTag(tx: Tx): Promise<string> {
  for (;;) {
    const tag = toAssetTag(await nextNumber(tx));
    if (!(await isAssetTagTaken(tx, tag))) return tag;
  }
}

// POR QUÉ: el upsert bloquea la fila como SELECT … FOR UPDATE y crea la primera sin carrera entre dos altas.
async function nextNumber(tx: Tx): Promise<number> {
  const rows = await tx.$queryRaw<{ ultimo_numero: number }[]>`
    INSERT INTO activos.correlativo_etiqueta (id, ultimo_numero)
    VALUES (1, 1)
    ON CONFLICT (id)
    DO UPDATE SET ultimo_numero = activos.correlativo_etiqueta.ultimo_numero + 1
    RETURNING ultimo_numero`;
  const allocated = rows[0]?.ultimo_numero;
  if (allocated === undefined)
    throw new Error("activos.correlativo_etiqueta no devolvió un correlativo");
  return allocated;
}

// POR QUÉ: sin la ciudad, porque un equipo cambia de ciudad y su etiqueta no; cinco dígitos con ceros.
export function toAssetTag(number: number): string {
  return `DIMA-${String(number).padStart(5, "0")}`;
}
