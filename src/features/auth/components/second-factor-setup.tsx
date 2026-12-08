// src/features/auth/components/second-factor-setup.tsx
// Alta de un dispositivo del segundo factor: confirma la contraseña (y, si la cuenta ya tiene dispositivos, un
// código de uno de ellos), le pone nombre y pasa al QR (AGENTS.md ADR-05).
"use client";

import { LoaderCircle } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { startTwoFactorDevice } from "../actions/start-two-factor-device";
import { AuthErrorAlert } from "./auth-error-alert";
import { SecondFactorEnroll } from "./second-factor-enroll";

type Props = { needsCurrentCode: boolean; continueHref: string };
type Enrollment = { deviceId: string; totpURI: string };

export function SecondFactorSetup({ needsCurrentCode, continueHref }: Props) {
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    setIsPending(true);
    const result = await startTwoFactorDevice({
      password: String(form.get("password") ?? ""),
      name: String(form.get("name") ?? ""),
      currentCode: String(form.get("currentCode") ?? ""),
    });
    setIsPending(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setEnrollment(result.data);
  }

  if (enrollment)
    return <SecondFactorEnroll {...enrollment} continueHref={continueHref} />;
  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4">
      <AuthErrorAlert message={error} />
      <Field id="setup-name" label="Nombre del dispositivo">
        <Input
          id="setup-name"
          name="name"
          placeholder="Celular de Ana"
          maxLength={60}
          required
          className="h-10"
        />
      </Field>
      <Field id="setup-password" label="Tu contraseña">
        <Input
          id="setup-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-10"
        />
      </Field>
      {needsCurrentCode && (
        <Field
          id="setup-current-code"
          label="Código de uno de tus dispositivos actuales"
        >
          <Input
            id="setup-current-code"
            name="currentCode"
            autoComplete="one-time-code"
            inputMode="numeric"
            maxLength={6}
            required
            className="h-10 text-center font-mono tracking-widest"
          />
        </Field>
      )}
      <Button type="submit" disabled={isPending} className="h-10">
        {isPending && (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        )}
        Continuar
      </Button>
    </form>
  );
}

function Field({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
