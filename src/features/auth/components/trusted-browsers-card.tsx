// src/features/auth/components/trusted-browsers-card.tsx
// Navegadores de confianza de la cuenta del portal en «Mi seguridad»: cuántos hay y «Dejar de confiar en todos»
// con la contraseña (AGENTS.md ADR-05, §2.11).
"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { forgetTrustedBrowsers } from "../actions/forget-trusted-browsers";
import { AuthErrorAlert } from "./auth-error-alert";

type Props = { count: number; days: number };

export function TrustedBrowsersCard({ count, days }: Props) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password"));
    setError(null);
    setIsPending(true);
    const result = await forgetTrustedBrowsers({ password });
    setIsPending(false);
    if (!result.ok) return setError(result.error.message);
    setIsOpen(false);
    router.refresh();
  }

  return (
    <section
      className="kr-surface grid gap-3 rounded-xl p-5"
      aria-labelledby="trusted-title"
    >
      <h2 id="trusted-title" className="font-medium">
        Navegadores de confianza
      </h2>
      <p className="text-sm text-muted-foreground">
        {count === 0
          ? `Ninguno. Al entrar puedes marcar «No pedir el código en este navegador por ${days} días».`
          : `${count === 1 ? "1 navegador entra" : `${count} navegadores entran`} sin pedir el código (la contraseña sí). Si perdiste un equipo o alguien dejó de atender a DIMA, deja de confiar en todos.`}
      </p>
      {count > 0 && !isOpen && (
        <Button
          type="button"
          variant="outline"
          className="justify-self-start"
          onClick={() => setIsOpen(true)}
        >
          Dejar de confiar en todos
        </Button>
      )}
      {isOpen && (
        <form onSubmit={onSubmit} noValidate className="grid gap-2">
          <AuthErrorAlert message={error} />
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
            <Button type="submit" variant="destructive" disabled={isPending}>
              {isPending && (
                <LoaderCircle className="animate-spin" aria-hidden />
              )}
              Dejar de confiar
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
