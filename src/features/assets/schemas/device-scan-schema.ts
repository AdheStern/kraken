// src/features/assets/schemas/device-scan-schema.ts
// Formato del texto que genera el script de registro de equipos (QR o «Copiar datos»; AGENTS.md §2.12): JSON con
// `k: "kraken-equipo"` y su versión. Lo valida el navegador antes de llenar el alta; la action vuelve a validar el alta.
import { z } from "zod";
import type { DeviceScan } from "@/domain/assets/device-scan/to-device-draft";

const text = z
  .string()
  .max(200)
  .nullish()
  .transform((v) => v ?? null);
const bytes = z
  .number()
  .nonnegative()
  .nullish()
  .transform((v) => v ?? null);
const list = <T extends z.ZodType>(item: T) =>
  z
    .array(item)
    .max(8)
    .nullish()
    .transform((v) => v ?? []);

const deviceScanSchema = z.object({
  k: z.literal("kraken-equipo"),
  v: z.literal(1),
  pc: z.object({
    mf: text,
    md: text,
    sn: text,
    ch: list(z.number().int()),
    hn: text,
    os: text,
    osv: text,
    dom: text,
    bl: z
      .boolean()
      .nullish()
      .transform((v) => v ?? null),
    av: text,
  }),
  cpu: list(z.object({ md: text })),
  ram: list(z.object({ mf: text, pn: text, sn: text, b: bytes })),
  dsk: list(z.object({ mf: text, md: text, sn: text, b: bytes })),
  bat: list(z.object({ mf: text, md: text, sn: text })),
  gpu: list(z.object({ md: text })),
});

export function parseDeviceScan(
  raw: string,
): { ok: true; scan: DeviceScan } | { ok: false; message: string } {
  let json: unknown;
  try {
    json = JSON.parse(raw.trim());
  } catch {
    return { ok: false, message: NOT_OURS };
  }
  const parsed = deviceScanSchema.safeParse(json);
  if (parsed.success) return { ok: true, scan: parsed.data };
  const isOurs =
    typeof json === "object" &&
    json !== null &&
    "k" in json &&
    json.k === "kraken-equipo";
  return {
    ok: false,
    message: isOurs
      ? "Los datos del equipo están incompletos o son de otra versión del script. Descarga el script de nuevo y vuelve a ejecutarlo."
      : NOT_OURS,
  };
}

const NOT_OURS =
  "Ese código no es del script de registro de Kraken. Ejecuta el script en el equipo y lee el QR que muestra.";
