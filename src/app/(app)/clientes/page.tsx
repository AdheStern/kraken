// src/app/(app)/clientes/page.tsx
// Clientes con búsqueda por razón social o NIT, para todo el personal (decisión 2026-11-06): quien gestiona
// clientes los crea; el resto abre la ficha para ver y agregar contactos (§2.9). La pestaña «Grupos» (?vista=grupos)
// muestra los grupos empresariales con sus empresas (decisión 2026-11-17) y «Proveedores» (?vista=proveedores), los
// proveedores, para ver y agregar sus contactos (decisión 2026-11-30).
import { BookUser, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { buttonVariants } from "@/components/ui/button";
import { GooeyNav } from "@/components/ui/gooey-nav";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminSearch } from "@/features/admin/components/admin-search";
import { CustomerGroupList } from "@/features/admin/components/customer-group-list";
import { CustomerTable } from "@/features/admin/components/customer-table";
import { listCustomerGroups } from "@/features/admin/queries/list-customer-groups";
import { listCustomers } from "@/features/admin/queries/list-customers";
import { SupplierTable } from "@/features/customers/components/supplier-table";
import { listSuppliers } from "@/features/customers/queries/list-suppliers";
import {
  canBrowseContacts,
  canManageCustomers,
} from "@/server/authz/contact-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Clientes" };

const VIEWS = [
  {
    key: "clientes",
    label: "Clientes",
    href: "/clientes",
    placeholder: "Buscar por razón social o NIT",
  },
  {
    key: "grupos",
    label: "Grupos",
    href: "/clientes?vista=grupos",
    placeholder: "Buscar por grupo o por una de sus empresas",
  },
  {
    key: "proveedores",
    label: "Proveedores",
    href: "/clientes?vista=proveedores",
    placeholder: "Buscar proveedor por nombre o NIT",
  },
];

export default function CustomersPage({
  searchParams,
}: PageProps<"/clientes">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <Customers searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Customers({
  searchParams,
}: Pick<PageProps<"/clientes">, "searchParams">) {
  const user = await requireUser();
  if (!canBrowseContacts(user)) notFound();
  const { q, vista } = await searchParams;
  const search = typeof q === "string" ? q : "";
  const view = VIEWS.find((v) => v.key === vista) ?? VIEWS[0];
  return (
    <>
      <ModuleHeading
        title="Clientes"
        description="Razón social, NIT, sucursales y contactos. Un cliente dado de baja deja de ofrecerse en los CV nuevos; su historial no cambia."
        actions={
          <>
            <Link
              href="/clientes/contactos"
              className={buttonVariants({ variant: "outline" })}
            >
              <BookUser aria-hidden="true" />
              Directorio de contactos
            </Link>
            {canManageCustomers(user) && (
              <Link href="/clientes/nuevo" className={buttonVariants()}>
                <Plus aria-hidden="true" />
                Nuevo cliente
              </Link>
            )}
          </>
        }
      />
      <GooeyNav
        label="Clientes, grupos empresariales o proveedores"
        active={view.key}
        items={VIEWS.map((v) => ({ key: v.key, label: v.label, href: v.href }))}
      />
      <AdminSearch
        action="/clientes"
        defaultValue={search}
        keep={view.key === "clientes" ? {} : { vista: view.key }}
        placeholder={view.placeholder}
      />
      {view.key === "grupos" ? (
        <CustomerGroupList
          groups={await listCustomerGroups(search)}
          search={search}
        />
      ) : view.key === "proveedores" ? (
        <SupplierTable
          suppliers={await listSuppliers(search)}
          search={search}
        />
      ) : (
        <CustomerTable
          customers={await listCustomers(search)}
          search={search}
        />
      )}
    </>
  );
}
