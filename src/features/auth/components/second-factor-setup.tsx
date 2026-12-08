// src/features/auth/components/second-factor-setup.tsx
// Registro obligatorio del segundo factor de una cuenta con contraseña: confirma la contraseña y genera el
// secreto de la app autenticadora (AGENTS.md ADR-05). Va por /api/auth para que aplique su límite de intentos.
"use client";

import { LoaderCircle } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { toSecondFactorMessage } from "../sign-in-errors";
import { AuthErrorAlert } from "./auth-error-alert";
import { SecondFactorEnroll } from "./second-factor-enroll";

type Enrollment = { totpURI: string; backupCodes: string[] };

export function SecondFactorSetup() {
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(
      new FormData(event.currentTarget).get("password") ?? "",
    );
    if (!password) {
      setError("Escribe tu contraseña.");
      return;
    }
    setError(null);
    setIsPending(true);
    const { data, error: failure } = await authClient.twoFactor.enable({
      password,
    });
    setIsPending(false);
    if (failure || data?.method !== "totp") {
      setError(toSecondFactorMessage(failure ?? {}));
      return;
    }
    setEnrollment({ totpURI: data.totpURI, backupCodes: data.backupCodes });
  }

  if (enrollment) return <SecondFactorEnroll {...enrollment} />;
  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4">
      <AuthErrorAlert message={error} />
      <div className="grid gap-2">
        <Label htmlFor="setup-password">Confirma tu contraseña</Label>
        <Input
          id="setup-password"
          name="password"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          className="h-10"
        />
      </div>
      <Button type="submit" disabled={isPending} className="h-10">
        {isPending && (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        )}
        Continuar
      </Button>
    </form>
  );
}
