// src/features/auth/components/second-factor-enroll.tsx
// Muestra el QR y la clave de un dispositivo nuevo y lo confirma con su primer código; si es el primero de la
// cuenta, muestra los códigos de respaldo (AGENTS.md ADR-05).
"use client";

import { LoaderCircle } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { confirmTwoFactorDevice } from "../actions/confirm-two-factor-device";
import { AuthErrorAlert } from "./auth-error-alert";
import { BackupCodesView } from "./backup-codes-view";
import { QrCode } from "./qr-code";

type Props = { deviceId: string; totpURI: string; continueHref: string };

export function SecondFactorEnroll({ deviceId, totpURI, continueHref }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const secret = new URL(totpURI).searchParams.get("secret") ?? "";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "");
    setError(null);
    setIsPending(true);
    const result = await confirmTwoFactorDevice({ deviceId, code });
    if (!result.ok) {
      setIsPending(false);
      setError(result.error.message);
      return;
    }
    if (result.data.backupCodes) setBackupCodes(result.data.backupCodes);
    else window.location.assign(continueHref);
  }

  if (backupCodes)
    return <BackupCodesView codes={backupCodes} continueHref={continueHref} />;
  return (
    <div className="grid gap-6">
      <section className="grid justify-items-center gap-3 text-center">
        <p className="text-sm">
          1. Escanea el código con la app autenticadora del dispositivo
          (Microsoft Authenticator, Google Authenticator u otra).
        </p>
        <QrCode value={totpURI} label="Código QR de la app autenticadora" />
        <p className="text-sm text-muted-foreground">
          ¿No puedes escanear? Escribe esta clave en la app:
        </p>
        <code className="rounded-md bg-muted px-2 py-1 font-mono text-sm break-all select-all">
          {secret}
        </code>
      </section>
      <form noValidate onSubmit={onSubmit} className="grid gap-3">
        <AuthErrorAlert message={error} />
        <Label htmlFor="enroll-code">
          2. Escribe el código que muestra la app
        </Label>
        <Input
          id="enroll-code"
          name="code"
          autoComplete="one-time-code"
          inputMode="numeric"
          maxLength={6}
          required
          className="h-10 text-center font-mono tracking-widest"
        />
        <Button type="submit" disabled={isPending} className="h-10">
          {isPending && (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          )}
          Confirmar dispositivo
        </Button>
      </form>
    </div>
  );
}
