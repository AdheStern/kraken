// src/features/auth/components/second-factor-enroll.tsx
// Muestra el QR y la clave de un dispositivo nuevo y lo confirma con su primer código; si es el primero de la
// cuenta, muestra los códigos de respaldo (AGENTS.md ADR-05). Se confirma solo al completar los 6 dígitos.
"use client";

import { LoaderCircle } from "lucide-react";
import { type FormEvent, useState } from "react";
import { OtpInput } from "@/components/otp-input/otp-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { confirmTwoFactorDevice } from "../actions/confirm-two-factor-device";
import { AuthErrorAlert } from "./auth-error-alert";
import { BackupCodesView } from "./backup-codes-view";
import { QrCode } from "./qr-code";
import { useCodeAttempt } from "./use-code-attempt";

type Props = { deviceId: string; totpURI: string; continueHref: string };

export function SecondFactorEnroll({ deviceId, totpURI, continueHref }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const attempt = useCodeAttempt();
  const secret = new URL(totpURI).searchParams.get("secret") ?? "";

  async function confirm(code: string) {
    if (isPending) return;
    if (code.length < 6) {
      setError("Escribe los 6 dígitos.");
      return;
    }
    setError(null);
    setIsPending(true);
    const result = await confirmTwoFactorDevice({ deviceId, code });
    if (!result.ok) {
      setIsPending(false);
      setError(result.error.message);
      attempt.fail();
      return;
    }
    await attempt.succeed();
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
      <form
        noValidate
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          void confirm(attempt.code);
        }}
        className="grid gap-3"
      >
        <AuthErrorAlert message={error} />
        <Label id="enroll-code-label" htmlFor="enroll-code">
          2. Escribe el código que muestra la app
        </Label>
        <OtpInput
          key={attempt.round}
          id="enroll-code"
          aria-labelledby="enroll-code-label"
          status={attempt.status}
          disabled={isPending}
          onChange={attempt.change}
          onComplete={(code) => void confirm(code)}
          autoFocus={attempt.round > 0}
          className="justify-self-center"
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
