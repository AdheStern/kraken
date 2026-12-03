// src/features/assets/components/asset-scan-search.tsx
// Busca un equipo leyendo su etiqueta o serial con la cámara (AGENTS.md §2.12). El lector físico actúa como
// teclado y ya escribe en el buscador; esto cubre la tablet o el celular sin lector.
"use client";

import { useRouter } from "next/navigation";
import { CameraScanDialog } from "@/components/scan/camera-scan-dialog";

export function AssetScanSearch() {
  const router = useRouter();
  return (
    <CameraScanDialog
      once
      label="Leer la etiqueta con la cámara"
      triggerClassName="h-9 px-3"
      onScan={(text) => {
        router.push(`/activos?q=${encodeURIComponent(text.trim())}`);
        return { ok: true, message: `Buscando ${text}` };
      }}
    />
  );
}
