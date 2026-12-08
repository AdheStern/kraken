// src/features/auth/components/own-devices-list.tsx
// Dispositivos del segundo factor de la propia cuenta, con «Quitar» confirmado con la contraseña; el último no se
// quita (AGENTS.md ADR-05).
"use client";

import { LoaderCircle, Smartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { removeOwnTwoFactorDevice } from "../actions/remove-own-two-factor-device";
import type { DeviceView } from "../types";
import { AuthErrorAlert } from "./auth-error-alert";

export function OwnDevicesList({ devices }: { devices: DeviceView[] }) {
  const router = useRouter();
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const isOnlyOne = devices.length === 1;

  async function onRemove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!removing) return;
    const password = String(new FormData(event.currentTarget).get("password"));
    setError(null);
    setIsPending(true);
    const result = await removeOwnTwoFactorDevice({
      deviceId: removing,
      password,
    });
    setIsPending(false);
    if (!result.ok) return setError(result.error.message);
    setRemoving(null);
    router.refresh();
  }

  return (
    <ul className="grid gap-2">
      {devices.map((device) => (
        <li key={device.id} className="kr-surface grid gap-3 rounded-xl p-4">
          <div className="flex items-center gap-3">
            <Smartphone className="size-5 text-muted-foreground" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{device.name}</p>
              <p className="text-xs text-muted-foreground">
                Agregado el {device.addedOn} ·{" "}
                {device.lastUsed
                  ? `último uso ${device.lastUsed}`
                  : "aún sin usar"}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isOnlyOne}
              title={isOnlyOne ? "Agrega otro antes de quitar este" : undefined}
              onClick={() => {
                setError(null);
                setRemoving(removing === device.id ? null : device.id);
              }}
            >
              Quitar
            </Button>
          </div>
          {removing === device.id && (
            <form onSubmit={onRemove} className="grid gap-2" noValidate>
              <AuthErrorAlert message={error} />
              <p className="text-sm">
                Desde ahora sus códigos no te dejarán entrar. Confirma con tu
                contraseña.
              </p>
              <div className="flex flex-wrap gap-2">
                <Input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  aria-label="Tu contraseña"
                  placeholder="Tu contraseña"
                  required
                  className="h-9 max-w-xs"
                />
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={isPending}
                >
                  {isPending && (
                    <LoaderCircle className="animate-spin" aria-hidden />
                  )}
                  Quitar dispositivo
                </Button>
              </div>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}
