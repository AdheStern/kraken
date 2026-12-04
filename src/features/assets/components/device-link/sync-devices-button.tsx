// src/features/assets/components/device-link/sync-devices-button.tsx
// «Sincronizar ahora»: TI corre al momento la sincronización con Intune y Entra sin esperar a la de las 03:00
// (AGENTS.md §2.12) y ve cuántos equipos enlazó, actualizó y dejó sin enlazar.
"use client";

import { LoaderCircle, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { syncDevicesNow } from "../../actions/sync-devices-now";

type Outcome = { tone: "ok" | "error"; text: string };

export function SyncDevicesButton() {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  async function run() {
    setIsPending(true);
    setOutcome(null);
    const response = await syncDevicesNow();
    setIsPending(false);
    router.refresh();
    if (!response.ok) {
      // POR QUÉ: si la pasada arrancó y falló, su motivo ya se ve en la tarjeta de la última sincronización.
      const failedPass = response.error.code === "EXTERNAL_UNAVAILABLE";
      setOutcome({
        tone: "error",
        text: failedPass
          ? "La sincronización falló; el motivo está abajo."
          : response.error.message,
      });
      return;
    }
    const data = response.data;
    setOutcome({
      tone: "ok",
      text:
        data.status === "RUNNING"
          ? "La sincronización sigue en curso. Recarga la página en un minuto."
          : `Listo: ${data.result.linked} enlazados, ${data.result.updated} fichas actualizadas y ${data.result.unlinked} sin enlazar.`,
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button type="button" onClick={run} disabled={isPending}>
        {isPending ? (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        ) : (
          <RefreshCw aria-hidden="true" />
        )}
        {isPending ? "Sincronizando…" : "Sincronizar ahora"}
      </Button>
      <p
        aria-live="polite"
        className={
          outcome?.tone === "error"
            ? "max-w-sm text-right text-sm text-destructive"
            : "max-w-sm text-right text-sm text-muted-foreground"
        }
      >
        {outcome?.text}
      </p>
    </div>
  );
}
