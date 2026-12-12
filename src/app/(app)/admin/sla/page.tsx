// src/app/(app)/admin/sla/page.tsx
// Políticas de SLA generales por modalidad y prioridad: tiempo de primera respuesta y de resolución, y los clientes
// con SLA propio (AGENTS.md §2.7, §5 Administración; decisión 2026-12-12). Solo para el administrador del sistema.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminBackLink } from "@/features/admin/components/admin-back-link";
import { SlaPolicyRow } from "@/features/sla/components/sla-policy-row";
import { getSlaPolicies } from "@/features/sla/queries/get-sla-policies";
import { listCustomersWithOwnSla } from "@/features/sla/queries/list-customers-with-own-sla";
import { canManageGeneralSla } from "@/server/authz/sla-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Políticas de SLA" };

const MODALITY_TITLES = {
  H8X5: "8x5 · horas de oficina de la ciudad del ticket",
  H24X7: "24x7 · todas las horas",
} as const;

export default function SlaAdminPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6">
      <AdminBackLink />
      <ModuleHeading
        title="Políticas de SLA"
        description="Tiempo comprometido de primera respuesta y de resolución para todos los clientes. Una empresa con SLA propio lo tiene en la pestaña «SLA» de su ficha y reemplaza al general en esa prioridad. El reloj se pausa mientras el ticket espera al cliente; en 8x5 cuenta solo el horario de la ciudad del ticket."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <SlaPolicies />
      </Suspense>
    </main>
  );
}

async function SlaPolicies() {
  const user = await requireUser();
  if (!canManageGeneralSla(user)) notFound();
  const [rows, customers] = await Promise.all([
    getSlaPolicies(),
    listCustomersWithOwnSla(),
  ]);
  return (
    <>
      {(["H8X5", "H24X7"] as const).map((modality) => (
        <section
          key={modality}
          className="grid gap-3"
          aria-labelledby={`sla-${modality}`}
        >
          <h2 id={`sla-${modality}`} className="text-sm font-medium">
            {MODALITY_TITLES[modality]}
          </h2>
          <ul className="kr-solid divide-y divide-border/60 rounded-xl">
            {rows
              .filter((r) => r.modality === modality)
              .map((row) => (
                <SlaPolicyRow
                  key={`${row.modality}-${row.priority}`}
                  row={row}
                />
              ))}
          </ul>
        </section>
      ))}
      <CustomersWithOwnSla customers={customers} />
    </>
  );
}

function CustomersWithOwnSla({
  customers,
}: {
  customers: Awaited<ReturnType<typeof listCustomersWithOwnSla>>;
}) {
  return (
    <section className="grid gap-3" aria-labelledby="sla-clientes">
      <h2 id="sla-clientes" className="text-sm font-medium">
        Clientes con SLA propio
      </h2>
      {customers.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Todas las empresas usan el SLA general. Para darle uno propio a una,
          ábrela en Clientes y entra a su pestaña «SLA».
        </p>
      ) : (
        <ul className="kr-solid divide-y divide-border/60 rounded-xl">
          {customers.map((c) => (
            <li key={c.id} className="flex justify-between gap-4 px-4 py-3">
              <Link
                href={`/clientes/${c.id}?pestana=sla`}
                className="text-sm font-medium hover:underline"
              >
                {c.name}
              </Link>
              <span className="text-xs text-muted-foreground tabular-nums">
                {c.policies}{" "}
                {c.policies === 1 ? "prioridad propia" : "prioridades propias"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
