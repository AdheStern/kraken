// src/app/(app)/clientes/proveedores/[id]/page.tsx
// Ficha de un proveedor con sus contactos (decisión 2026-11-30): los mismos permisos que los de un cliente (§2.9),
// sin sucursales ni «Compartir». Su nombre y NIT se editan en el catálogo de proveedores de Administración.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { z } from "zod";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminBackLink } from "@/features/admin/components/admin-back-link";
import { ContactsPanel } from "@/features/admin/components/contacts-panel";
import { getContactFormOptions } from "@/features/admin/queries/get-contact-form-options";
import { getCustomerFormOptions } from "@/features/admin/queries/get-customer-form-options";
import { getSupplier } from "@/features/customers/queries/get-supplier";
import {
  canBrowseContacts,
  canManageContacts,
} from "@/server/authz/contact-permissions";
import { requireUser } from "@/server/session";

// POR QUÉ: cache() comparte la lectura entre el título de la pestaña y la página.
const loadSupplier = cache(async (id: string) => {
  const user = await requireUser();
  if (!canBrowseContacts(user) || !z.uuid().safeParse(id).success) return null;
  const supplier = await getSupplier(user, id);
  return supplier ? { user, supplier } : null;
});

export async function generateMetadata({
  params,
}: PageProps<"/clientes/proveedores/[id]">): Promise<Metadata> {
  const loaded = await loadSupplier((await params).id);
  return { title: loaded?.supplier.name ?? "Proveedor" };
}

export default function SupplierPage({
  params,
}: PageProps<"/clientes/proveedores/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <AdminBackLink href="/clientes?vista=proveedores" label="Proveedores" />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <Supplier params={params} />
      </Suspense>
    </main>
  );
}

async function Supplier({
  params,
}: Pick<PageProps<"/clientes/proveedores/[id]">, "params">) {
  const loaded = await loadSupplier((await params).id);
  if (!loaded) notFound();
  const { user, supplier } = loaded;
  const [{ municipalities }, contactOptions] = await Promise.all([
    getCustomerFormOptions(),
    getContactFormOptions(),
  ]);
  const status = supplier.isActive
    ? "Proveedor activo."
    : "Proveedor dado de baja.";
  return (
    <>
      <ModuleHeading
        title={supplier.name}
        description={`${supplier.taxId ? `NIT ${supplier.taxId} · ` : ""}${status} Su nombre y NIT se editan en el catálogo de proveedores.`}
      />
      <section className="grid gap-3" aria-labelledby="contactos-proveedor">
        <h2 id="contactos-proveedor" className="text-sm font-medium">
          Contactos · {supplier.contacts.filter((c) => c.isActive).length}
        </h2>
        <ContactsPanel
          company={{ kind: "PROVEEDOR", id: supplier.id }}
          contacts={supplier.contacts}
          canManage={canManageContacts(user)}
          canShare={false}
          options={{ ...contactOptions, municipalities, branches: [] }}
        />
      </section>
    </>
  );
}
