// src/app/(app)/cliente/layout.tsx
// Portal de clientes (AGENTS.md §2.11): mientras la cuenta tenga la contraseña que fijó el administrador, toda
// pantalla del portal lleva a cambiarla.
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/server/session";

// POR QUÉ: la comprobación va junto a {children} y no envolviéndolos, para no retener el segmento entero
// detrás de la sesión (guía de autenticación con Cache Components de Next).
export default function CustomerPortalLayout({
  children,
}: LayoutProps<"/cliente">) {
  return (
    <>
      <Suspense fallback={null}>
        <PasswordGate />
      </Suspense>
      {children}
    </>
  );
}

async function PasswordGate() {
  const user = await requireUser();
  if (user.customer?.mustChangePassword) redirect("/cuenta/contrasena");
  return null;
}
