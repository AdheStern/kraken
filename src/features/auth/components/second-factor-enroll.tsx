// src/features/auth/components/second-factor-enroll.tsx
// Muestra el QR y la clave de la app autenticadora con los códigos de respaldo, y activa el segundo factor
// con el primer código correcto (AGENTS.md ADR-05).
"use client";

import { LoaderCircle } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { toSecondFactorMessage } from "../sign-in-errors";
import { AuthErrorAlert } from "./auth-error-alert";
import { QrCode } from "./qr-code";

type Props = { totpURI: string; backupCodes: string[] };

export function SecondFactorEnroll({ totpURI, backupCodes }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const secret = new URL(totpURI).searchParams.get("secret") ?? "";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "")
      .replace(/\s/g, "")
      .trim();
    if (!/^\d{6}$/.test(code)) {
      setError("Escribe los 6 dígitos que muestra la app.");
      return;
    }
    setError(null);
    setIsPending(true);
    const { error: failure } = await authClient.twoFactor.verifyTotp({ code });
    if (failure) {
      setIsPending(false);
      setError(toSecondFactorMessage(failure));
      return;
    }
    window.location.assign("/");
  }

  return (
    <div className="grid gap-6">
      <section className="grid justify-items-center gap-3 text-center">
        <p className="text-sm">
          1. Escanea el código con tu app autenticadora (Microsoft
          Authenticator, Google Authenticator u otra).
        </p>
        <QrCode value={totpURI} label="Código QR de la app autenticadora" />
        <p className="text-sm text-muted-foreground">
          ¿No puedes escanear? Escribe esta clave en la app:
        </p>
        <code className="rounded-md bg-muted px-2 py-1 font-mono text-sm break-all select-all">
          {secret}
        </code>
      </section>
      <section className="grid gap-2">
        <p className="text-sm">
          2. Guarda estos códigos de respaldo en un lugar seguro. Cada uno sirve
          una sola vez si pierdes el teléfono; no se vuelven a mostrar.
        </p>
        <ul className="grid grid-cols-2 gap-1 rounded-md bg-muted p-3 font-mono text-sm">
          {backupCodes.map((code) => (
            <li key={code}>{code}</li>
          ))}
        </ul>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="justify-self-start"
          onClick={() => navigator.clipboard.writeText(backupCodes.join("\n"))}
        >
          Copiar códigos
        </Button>
      </section>
      <form noValidate onSubmit={onSubmit} className="grid gap-3">
        <AuthErrorAlert message={error} />
        <Label htmlFor="enroll-code">
          3. Escribe el código que muestra la app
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
          Activar y entrar
        </Button>
      </form>
    </div>
  );
}
