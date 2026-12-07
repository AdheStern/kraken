// src/app/(app)/cuenta/contrasena/page.tsx
// La cuenta de un cliente cambia su contraseña (AGENTS.md §2.11). Fuera de /cliente para que la redirección
// obligatoria del portal no la alcance.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { ChangePasswordForm } from "@/features/auth/components/change-password-form";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Cambiar contraseña" };

export default function ChangePasswordPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Suspense
        fallback={<Skeleton className="h-72 w-full max-w-md rounded-xl" />}
      >
        <Content />
      </Suspense>
    </main>
  );
}

async function Content() {
  const user = await requireUser();
  if (!user.customer) notFound();
  return (
    <>
      <ModuleHeading
        title="Cambiar contraseña"
        description={
          user.customer.mustChangePassword
            ? "Antes de seguir, reemplaza la contraseña que te entregó DIMA por una que solo conozca tu equipo."
            : "La cuenta es de tu empresa: si alguien que la conocía deja de atender a DIMA, cámbiala aquí."
        }
      />
      <ChangePasswordForm />
    </>
  );
}
