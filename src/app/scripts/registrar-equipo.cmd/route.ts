// src/app/scripts/registrar-equipo.cmd/route.ts
// Descarga registrar-equipo.cmd, el lanzador de doble clic con el script de registro adentro (AGENTS.md §2.12).
// POR QUÉ: sin sesión (lo deja pasar src/proxy.ts): el equipo que se registra no la tiene; no lleva datos de Kraken.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { buildDeviceScriptLauncher } from "@/server/assets/build-device-script-launcher";

export const dynamic = "force-static";

export async function GET(): Promise<Response> {
  const source = await readFile(
    path.join(process.cwd(), "public", "scripts", "registrar-equipo.ps1"),
    "utf8",
  );
  return new Response(buildDeviceScriptLauncher(source), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": 'attachment; filename="registrar-equipo.cmd"',
      "Cache-Control": "no-cache",
    },
  });
}
