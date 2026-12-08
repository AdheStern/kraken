// src/app/(auth)/doble-factor/page.tsx
// Registro obligatorio del segundo factor de las cuentas con contraseña (cuenta de emergencia y portal de
// clientes) antes de usar Kraken (AGENTS.md ADR-05, §2.11).
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { SecondFactorSetup } from "@/features/auth/components/second-factor-setup";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { needsSecondFactorSetup } from "@/server/session";

export const metadata: Metadata = { title: "Activar el segundo factor" };

export default function SecondFactorPage() {
  return (
    <div className="flex flex-1 items-start justify-center px-4 py-10 sm:items-center">
      <div className="grid w-full max-w-md gap-5 rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
        <header className="grid gap-1.5">
          <h1 className="text-xl font-semibold">Activa el segundo factor</h1>
          <p className="text-sm text-muted-foreground">
            Esta cuenta entra con contraseña. Para protegerla, Kraken pedirá
            además un código de tu app autenticadora en cada inicio de sesión.
            Registra ahora un dispositivo; luego podrás sumar hasta 5.
          </p>
        </header>
        <Suspense fallback={<Skeleton className="h-40 w-full" />}>
          <Gate />
        </Suspense>
        <div className="justify-self-start">
          <SignOutButton />
        </div>
      </div>
    </div>
  );
}

async function Gate() {
  if (!(await needsSecondFactorSetup())) redirect("/");
  return <SecondFactorSetup needsCurrentCode={false} continueHref="/" />;
}
