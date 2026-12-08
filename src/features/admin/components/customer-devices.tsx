// src/features/admin/components/customer-devices.tsx
// Dispositivos del segundo factor de una cuenta de cliente en su ficha: el administrador quita el de quien ya no
// debe entrar; quitar el último le pide registrarlo de nuevo (§2.11, ADR-05).
"use client";

import { Smartphone } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { removeCustomerTwoFactorDevice } from "../actions/remove-customer-two-factor-device";
import type { CustomerDeviceView } from "../types";
import { useAdminAction } from "./use-admin-action";

type Props = { userId: string; devices: CustomerDeviceView[] };

export function CustomerDevices({ userId, devices }: Props) {
  const { isPending, error, run } = useAdminAction();
  const [confirming, setConfirming] = useState<string | null>(null);
  const isOnlyOne = devices.length === 1;

  return (
    <div className="grid gap-2">
      <ul className="grid gap-1.5">
        {devices.map((device) => (
          <li
            key={device.id}
            className="flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-sm"
          >
            <Smartphone className="size-4 text-muted-foreground" aria-hidden />
            <span className="font-medium">{device.name}</span>
            <span className="flex-1 text-xs text-muted-foreground">
              Agregado el {device.addedOn} ·{" "}
              {device.lastUsed ? `último uso ${device.lastUsed}` : "sin usar"}
            </span>
            {confirming === device.id ? (
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={isPending}
                onClick={async () => {
                  const ok = await run(() =>
                    removeCustomerTwoFactorDevice({
                      userId,
                      deviceId: device.id,
                    }),
                  );
                  if (ok) setConfirming(null);
                }}
              >
                {isOnlyOne ? "Quitar y restablecer" : "Confirmar"}
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setConfirming(device.id)}
              >
                Quitar
              </Button>
            )}
          </li>
        ))}
      </ul>
      {confirming && isOnlyOne && (
        <p className="text-xs text-muted-foreground">
          Es su único dispositivo: al quitarlo se cierran sus sesiones y
          registra uno nuevo al entrar.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
