// src/features/notifications/components/push-toggle-item.tsx
// «Avisos en este dispositivo» al pie de la campana: activa o desactiva el push de los avisos que piden una acción.
// Sin llaves VAPID en el servidor o en un navegador sin push, no se muestra.
"use client";

import { BellOff, BellRing } from "lucide-react";
import { useTransition } from "react";
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { usePushSubscription } from "./use-push-subscription";

const HINTS = {
  denied:
    "El navegador bloqueó los avisos de Kraken. Permítelos en la configuración del sitio.",
  "install-first":
    "Para recibir avisos en el iPhone o iPad, instala Kraken: Compartir → Agregar a inicio.",
} as const;

export function PushToggleItem({ publicKey }: { publicKey: string | null }) {
  const { state, error, enable, disable } = usePushSubscription(publicKey);
  const [isPending, startTransition] = useTransition();
  if (state === "loading" || state === "unsupported") return null;

  const isOn = state === "on";
  const hint =
    state === "denied" || state === "install-first" ? HINTS[state] : error;
  const toggle = (event: { preventDefault: () => void }) => {
    event.preventDefault();
    startTransition(() => (isOn ? disable() : enable()));
  };

  return (
    <>
      <DropdownMenuSeparator />
      {(state === "on" || state === "off") && (
        <DropdownMenuItem onClick={toggle} disabled={isPending}>
          {isOn ? (
            <BellOff aria-hidden="true" />
          ) : (
            <BellRing aria-hidden="true" />
          )}
          {isOn
            ? "Dejar de recibir avisos aquí"
            : "Recibir avisos en este dispositivo"}
        </DropdownMenuItem>
      )}
      {hint && (
        <output className="block px-1.5 py-1.5 text-xs text-muted-foreground">
          {hint}
        </output>
      )}
    </>
  );
}
