// src/features/sales-control/components/header/header-section.tsx
// Grupo con título dentro de la cabecera del CV (Identificación, Personas, Cliente…).
import type { ReactNode } from "react";

export function HeaderSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="grid gap-4 border-t pt-5 first:border-t-0 first:pt-0 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      <legend className="mb-1 pr-3 text-sm font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}
