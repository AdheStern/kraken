// src/features/assets/schemas/unlinked-device-filters.ts
// Filtros de «Sin enlazar» desde la URL (q, fuente, motivo); un valor inválido se ignora (AGENTS.md §2.12).
import { z } from "zod";
import type { UnlinkedDeviceFilters } from "../unlinked-device-types";

const schema = z.object({
  q: z.string().trim().max(100).catch(""),
  fuente: z.enum(["INTUNE", "ENTRA"]).nullable().catch(null),
  motivo: z
    .enum(["SIN_COINCIDENCIA", "VARIAS_COINCIDENCIAS"])
    .nullable()
    .catch(null),
});

export function toUnlinkedDeviceFilters(
  raw: Record<string, string | string[] | undefined>,
): UnlinkedDeviceFilters {
  const first = (key: string) => {
    const value = raw[key];
    return Array.isArray(value) ? value[0] : (value ?? null);
  };
  const p = schema.parse({
    q: first("q") ?? "",
    fuente: first("fuente"),
    motivo: first("motivo"),
  });
  return { search: p.q, source: p.fuente, reason: p.motivo };
}
