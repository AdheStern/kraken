// src/features/auth/components/second-factor-form.tsx
// Segundo paso del acceso con contraseña: el código de la app autenticadora o uno de respaldo, con la opción de
// confiar en el navegador por 30 días (solo cuentas del portal; AGENTS.md ADR-05).
// POR QUÉ: no se verifica solo al completar el código, porque la casilla de confianza va después.
// POR QUÉ: va por /api/auth, como la contraseña, para que apliquen el límite de intentos y el bloqueo de la cuenta.
"use client";

import { LoaderCircle } from "lucide-react";
import { type FormEvent, useState } from "react";
import { OtpInput } from "@/components/otp-input/otp-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import {
  TRUST_DEVICE_DAYS,
  VERIFY_DEVICE_PATH,
} from "@/server/security/two-factor-policy";
import { toSecondFactorMessage } from "../sign-in-errors";
import { AuthErrorAlert } from "./auth-error-alert";
import { useCodeAttempt } from "./use-code-attempt";

type Props = { callbackURL: string; onRestart: () => void };

export function SecondFactorForm({ callbackURL, onRestart }: Props) {
  const [usesBackup, setUsesBackup] = useState(false);
  const [trustDevice, setTrustDevice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const attempt = useCodeAttempt();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = usesBackup
      ? String(new FormData(event.currentTarget).get("code") ?? "").replace(
          /\s/g,
          "",
        )
      : attempt.code;
    if (!code || (!usesBackup && code.length < 6)) {
      setError(usesBackup ? "Escribe el código." : "Escribe los 6 dígitos.");
      return;
    }
    setError(null);
    setIsPending(true);
    const { error: failure } = usesBackup
      ? await authClient.twoFactor.verifyBackupCode({ code })
      : await authClient.$fetch(VERIFY_DEVICE_PATH, {
          method: "POST",
          body: { code, trustDevice },
        });
    if (failure) {
      setIsPending(false);
      setError(toSecondFactorMessage(failure));
      if (!usesBackup) attempt.fail();
      return;
    }
    // POR QUÉ: sin esperar el trazo verde: se dibuja mientras carga la página siguiente.
    if (!usesBackup) void attempt.succeed();
    window.location.assign(callbackURL);
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4 pt-4">
      <AuthErrorAlert message={error} />
      <div className="grid gap-2">
        <Label id="second-factor-label" htmlFor="second-factor-code">
          {usesBackup ? "Código de respaldo" : "Código de 6 dígitos"}
        </Label>
        {usesBackup ? (
          <Input
            id="second-factor-code"
            name="code"
            autoComplete="one-time-code"
            maxLength={32}
            autoFocus
            required
            className="h-10 bg-background/60 text-center font-mono tracking-widest"
          />
        ) : (
          <OtpInput
            key={attempt.round}
            id="second-factor-code"
            aria-labelledby="second-factor-label"
            status={attempt.status}
            disabled={isPending}
            onChange={attempt.change}
            autoFocus
            className="justify-self-center"
          />
        )}
        <p className="text-sm text-muted-foreground">
          {usesBackup
            ? "Cada código de respaldo sirve una sola vez."
            : "Ábrelo en tu app autenticadora (Microsoft Authenticator, Google Authenticator u otra)."}
        </p>
      </div>
      {!usesBackup && (
        <Label className="flex items-start gap-2 text-sm font-normal">
          <Checkbox
            checked={trustDevice}
            onCheckedChange={(checked) => setTrustDevice(checked === true)}
            className="mt-0.5"
          />
          <span>
            No pedir el código en este navegador por {TRUST_DEVICE_DAYS} días
            <span className="block text-muted-foreground">
              Solo en un equipo que no compartes. La contraseña se sigue
              pidiendo. No aplica a la cuenta de emergencia.
            </span>
          </span>
        </Label>
      )}
      <Button
        type="submit"
        variant="secondary"
        disabled={isPending}
        className="h-10 w-full text-sm"
      >
        {isPending && (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        )}
        {isPending ? "Verificando…" : "Verificar"}
      </Button>
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <Button
          type="button"
          variant="link"
          className="h-auto p-0"
          onClick={() => {
            setUsesBackup(!usesBackup);
            setError(null);
          }}
        >
          {usesBackup
            ? "Usar la app autenticadora"
            : "Usar un código de respaldo"}
        </Button>
        <Button
          type="button"
          variant="link"
          className="h-auto p-0 text-muted-foreground"
          onClick={onRestart}
        >
          Volver
        </Button>
      </div>
    </form>
  );
}
