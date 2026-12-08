// src/features/auth/components/second-factor-form.tsx
// Segundo paso del acceso con contraseña: el código de la app autenticadora o uno de respaldo (AGENTS.md ADR-05).
// POR QUÉ: va por /api/auth, como la contraseña, para que apliquen el límite de intentos y el bloqueo de la cuenta.
"use client";

import { LoaderCircle } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { VERIFY_DEVICE_PATH } from "@/server/security/two-factor-policy";
import { toSecondFactorMessage } from "../sign-in-errors";
import { AuthErrorAlert } from "./auth-error-alert";

type Props = { callbackURL: string; onRestart: () => void };

export function SecondFactorForm({ callbackURL, onRestart }: Props) {
  const [usesBackup, setUsesBackup] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "")
      .replace(/\s/g, "")
      .trim();
    if (!code) {
      setError("Escribe el código.");
      return;
    }
    setError(null);
    setIsPending(true);
    const { error: failure } = usesBackup
      ? await authClient.twoFactor.verifyBackupCode({ code })
      : await authClient.$fetch(VERIFY_DEVICE_PATH, {
          method: "POST",
          body: { code },
        });
    if (failure) {
      setIsPending(false);
      setError(toSecondFactorMessage(failure));
      return;
    }
    window.location.assign(callbackURL);
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4 pt-4">
      <AuthErrorAlert message={error} />
      <div className="grid gap-2">
        <Label htmlFor="second-factor-code">
          {usesBackup ? "Código de respaldo" : "Código de 6 dígitos"}
        </Label>
        <Input
          key={usesBackup ? "backup" : "totp"}
          id="second-factor-code"
          name="code"
          autoComplete="one-time-code"
          inputMode={usesBackup ? "text" : "numeric"}
          maxLength={usesBackup ? 32 : 6}
          autoFocus
          required
          className="h-10 bg-background/60 text-center font-mono tracking-widest"
        />
        <p className="text-sm text-muted-foreground">
          {usesBackup
            ? "Cada código de respaldo sirve una sola vez."
            : "Ábrelo en tu app autenticadora (Microsoft Authenticator, Google Authenticator u otra)."}
        </p>
      </div>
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
