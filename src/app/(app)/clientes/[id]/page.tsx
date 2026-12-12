// src/app/(app)/clientes/[id]/page.tsx
// Ficha de un cliente: sus datos arriba y, debajo, sus contactos, sucursales, SLA y equipos y licencias en pestañas
// (decisiones 2026-11-07, 2026-12-09 y 2026-12-12); ?pestana= abre una. Quien no gestiona clientes la ve de solo lectura, agrega contactos y ve los de sus áreas (§2.9).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { z } from "zod";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { currentPeriodRef, monthKey } from "@/domain/dashboards/period";
import { AdminBackLink } from "@/features/admin/components/admin-back-link";
import { BranchesPanel } from "@/features/admin/components/branches-panel";
import { ContactsPanel } from "@/features/admin/components/contacts-panel";
import { CustomerForm } from "@/features/admin/components/customer-form";
import { CustomerGroupLine } from "@/features/admin/components/customer-group-line";
import { CustomerInternalButton } from "@/features/admin/components/customer-internal-button";
import { CustomerStatusButton } from "@/features/admin/components/customer-status-button";
import { CustomerTabs } from "@/features/admin/components/customer-tabs";
import { getContactFormOptions } from "@/features/admin/queries/get-contact-form-options";
import { getCustomer } from "@/features/admin/queries/get-customer";
import { getCustomerFormOptions } from "@/features/admin/queries/get-customer-form-options";
import { InstalledBasePanel } from "@/features/sales-control/components/installed-base/installed-base-panel";
import { listCustomerInstalledBase } from "@/features/sales-control/queries/list-customer-installed-base";
import { CustomerSlaPanel } from "@/features/sla/components/customer-sla-panel";
import { getCustomerSlaPolicies } from "@/features/sla/queries/get-sla-policies";
import { canMarkInternalCustomer } from "@/server/authz/admin-permissions";
import {
  canBrowseContacts,
  canCreateContacts,
  canManageContacts,
  canManageCustomers,
} from "@/server/authz/contact-permissions";
import { canListCvs } from "@/server/authz/cv-permissions";
import { canSeeInventory } from "@/server/authz/inventory-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { canManageCustomerSla } from "@/server/authz/sla-permissions";
import { canSeeTickets } from "@/server/authz/ticket-permissions";
import { systemClock } from "@/server/clock";
import { requireUser } from "@/server/session";

// POR QUÉ: cache() comparte la lectura entre el título de la pestaña y la página.
const loadCustomer = cache(async (id: string) => {
  const user = await requireUser();
  if (!canBrowseContacts(user) || !z.uuid().safeParse(id).success) return null;
  const customer = await getCustomer(user, id);
  return customer ? { user, customer } : null;
});

export async function generateMetadata({
  params,
}: PageProps<"/clientes/[id]">): Promise<Metadata> {
  const loaded = await loadCustomer((await params).id);
  return { title: loaded?.customer.name ?? "Cliente" };
}

export default function CustomerPage({
  params,
  searchParams,
}: PageProps<"/clientes/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <AdminBackLink href="/clientes" label="Clientes" />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <Customer params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const TABS = ["contactos", "sucursales", "sla", "equipos"];

async function Customer({
  params,
  searchParams,
}: Pick<PageProps<"/clientes/[id]">, "params" | "searchParams">) {
  const [loaded, { pestana }] = await Promise.all([
    params.then(({ id }) => loadCustomer(id)),
    searchParams,
  ]);
  if (!loaded) notFound();
  const { user, customer } = loaded;
  const can = permissions(user);
  const [options, contactOptions, equipment, sla] = await Promise.all([
    getCustomerFormOptions(),
    getContactFormOptions(),
    can.listCvs ? listCustomerInstalledBase(user, customer.id) : null,
    getCustomerSlaPolicies(customer.id),
  ]);
  return (
    <>
      <ModuleHeading
        title={customer.name}
        description={
          customer.isInternal
            ? "Cliente interno: sus tickets son el trabajo de DIMA para sí misma y no dejan horas pendientes sin bolsa."
            : customer.isActive
              ? "Cliente activo: se ofrece al crear un CV."
              : "Dado de baja: no se ofrece en los CV nuevos. Reactívalo para volver a venderle."
        }
        actions={
          <div className="flex flex-wrap items-start justify-end gap-2">
            {can.markInternal && (
              <CustomerInternalButton
                id={customer.id}
                isInternal={customer.isInternal}
              />
            )}
            {can.manageCustomer && (
              <CustomerStatusButton
                id={customer.id}
                isActive={customer.isActive}
              />
            )}
          </div>
        }
      />
      <CustomerGroupLine group={customer.group} />
      <CustomerForm
        key={customer.id}
        customer={customer}
        options={options}
        readOnly={!can.manageCustomer}
      />
      <CustomerTabs
        initial={
          typeof pestana === "string" &&
          TABS.includes(pestana) &&
          (pestana !== "equipos" || equipment)
            ? pestana
            : "contactos"
        }
        counts={{
          branches: customer.branches.length,
          contacts: customer.contacts.length,
        }}
        equipment={
          equipment
            ? {
                count: equipment.length,
                panel: (
                  <InstalledBasePanel
                    items={equipment}
                    canTraceSerials={can.traceSerials}
                  />
                ),
              }
            : undefined
        }
        sla={
          <CustomerSlaPanel
            customerId={customer.id}
            rows={sla}
            canManage={can.manageSla}
            reportMonth={can.slaReport ? currentMonth() : null}
          />
        }
        branches={
          <BranchesPanel
            customerId={customer.id}
            branches={customer.branches}
            municipalities={options.municipalities}
            canManage={can.manageCustomer}
          />
        }
        contacts={
          <ContactsPanel
            company={{ kind: "CLIENTE", id: customer.id }}
            contacts={customer.contacts}
            canManage={can.manageContacts}
            canShare={can.shareContacts}
            options={{
              ...contactOptions,
              municipalities: options.municipalities,
              branches: customer.branches
                .filter((b) => b.isActive)
                .map((b) => ({ id: b.id, label: b.name })),
            }}
          />
        }
      />
    </>
  );
}

function permissions(user: SessionUser) {
  return {
    manageCustomer: canManageCustomers(user),
    markInternal: canMarkInternalCustomer(user),
    manageContacts: canManageContacts(user),
    shareContacts: canCreateContacts(user),
    listCvs: canListCvs(user),
    traceSerials: canSeeInventory(user),
    manageSla: canManageCustomerSla(user),
    slaReport: canSeeTickets(user),
  };
}

function currentMonth(): string {
  const now = currentPeriodRef("MES", systemClock);
  return monthKey(now.year, now.index);
}
