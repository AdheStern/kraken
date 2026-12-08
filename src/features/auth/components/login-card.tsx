// src/features/auth/components/login-card.tsx
// Tarjeta de vidrio del login: el personal de DIMA entra con Microsoft; los clientes (y la cuenta de emergencia)
// con correo y contraseña en un despliegue debajo, que se abre solo con ?acceso=cliente.
"use client";

import { Building2, ChevronDown } from "lucide-react";
import { useState } from "react";
import { AdminSignInForm } from "./admin-sign-in-form";
import { AuthErrorAlert } from "./auth-error-alert";
import { MicrosoftSignInButton } from "./microsoft-sign-in-button";

type Props = {
  callbackURL: string;
  initialError: string | null;
  startWithPassword: boolean;
};

export function LoginCard({
  callbackURL,
  initialError,
  startWithPassword,
}: Props) {
  const [isAdminOpen, setIsAdminOpen] = useState(startWithPassword);
  const [error, setError] = useState(initialError);

  return (
    <div className="kr-glass w-full max-w-100 rounded-2xl p-6 sm:p-8">
      <h1 className="text-2xl font-semibold tracking-[-0.02em] text-balance">
        Inicia sesión
      </h1>
      <p className="mt-6 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Personal de DIMA
      </p>
      <div className="mt-2 grid gap-3">
        <AuthErrorAlert message={error} />
        <MicrosoftSignInButton callbackURL={callbackURL} onError={setError} />
      </div>

      <div className="mt-6 border-t border-border/70 pt-4">
        <button
          type="button"
          onClick={() => setIsAdminOpen((open) => !open)}
          aria-expanded={isAdminOpen}
          aria-controls="admin-access"
          className="flex w-full items-center gap-2 rounded-md py-1 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Building2 className="size-4 shrink-0" aria-hidden="true" />
          <span className="grid text-left">
            <span className="font-medium text-foreground">
              ¿Eres cliente de DIMA?
            </span>
            <span>Entra con el correo y la contraseña de tu empresa</span>
          </span>
          <ChevronDown
            className="ml-auto size-4 transition-transform duration-200 ease-out data-[open=true]:rotate-180"
            data-open={isAdminOpen}
            aria-hidden="true"
          />
        </button>
        <div
          id="admin-access"
          inert={!isAdminOpen}
          className="grid grid-rows-[0fr] opacity-0 transition-[grid-template-rows,opacity] duration-220 ease-out data-[open=true]:grid-rows-[1fr] data-[open=true]:opacity-100 motion-reduce:transition-none"
          data-open={isAdminOpen}
        >
          <div className="-mx-0.5 min-h-0 overflow-hidden px-0.5 pb-0.5">
            <AdminSignInForm callbackURL={callbackURL} />
          </div>
        </div>
      </div>
    </div>
  );
}
