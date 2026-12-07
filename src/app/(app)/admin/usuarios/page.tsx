// src/app/(app)/admin/usuarios/page.tsx
// Usuarios del sistema con sus roles, con búsqueda por nombre o correo (AGENTS.md §1 roles, §5 Administración), en
// dos pestañas: «Cuentas DIMA» (el personal) y «Cuentas de clientes» (?vista=clientes, el portal, §2.11).
// Solo para el administrador del sistema (§2.9).
import { Download, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { buttonVariants } from "@/components/ui/button";
import { GooeyNav } from "@/components/ui/gooey-nav";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminBackLink } from "@/features/admin/components/admin-back-link";
import { AdminSearch } from "@/features/admin/components/admin-search";
import { UserTable } from "@/features/admin/components/user-table";
import {
  countUsersByKind,
  listUsers,
} from "@/features/admin/queries/list-users";
import type { UserKind } from "@/features/admin/types";
import { canManageSystem } from "@/server/authz/admin-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Usuarios y roles" };

const VIEWS: readonly {
  key: UserKind;
  label: string;
  href: string;
  description: string;
}[] = [
  {
    key: "dima",
    label: "Cuentas DIMA",
    href: "/admin/usuarios",
    description:
      "Cada persona aparece al entrar por primera vez con su cuenta de Microsoft. Sus roles deciden qué ve; los permisos de varios roles se suman.",
  },
  {
    key: "clientes",
    label: "Cuentas de clientes",
    href: "/admin/usuarios?vista=clientes",
    description:
      "Una cuenta por empresa cliente: entra con correo y contraseña al portal y ve solo los tickets de su empresa y lo que le habilites.",
  },
];

export default function UsersPage({
  searchParams,
}: PageProps<"/admin/usuarios">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <AdminBackLink />
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <Users searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Users({
  searchParams,
}: Pick<PageProps<"/admin/usuarios">, "searchParams">) {
  const user = await requireUser();
  if (!canManageSystem(user)) notFound();
  const { q, vista } = await searchParams;
  const search = typeof q === "string" ? q : "";
  const view = VIEWS.find((v) => v.key === vista) ?? VIEWS[0];
  const [users, counts] = await Promise.all([
    listUsers(search, view.key),
    countUsersByKind(),
  ]);
  return (
    <>
      <ModuleHeading
        title="Usuarios y roles"
        description={view.description}
        actions={
          <div className="flex flex-wrap gap-2">
            {/* POR QUÉ: un route handler que descarga; <Link> intentaría navegar del lado del cliente. */}
            <a
              href="/api/admin/access-review.xlsx"
              className={buttonVariants({ variant: "outline" })}
            >
              <Download aria-hidden="true" />
              Revisión de accesos
            </a>
            {view.key === "clientes" && (
              <Link
                href="/admin/usuarios/clientes/nueva"
                className={buttonVariants()}
              >
                <Plus aria-hidden="true" />
                Cuenta de cliente
              </Link>
            )}
          </div>
        }
      />
      <GooeyNav
        label="Cuentas de DIMA o de clientes"
        active={view.key}
        items={VIEWS.map((v) => ({
          key: v.key,
          href: v.href,
          label: (
            <>
              {v.label}
              <span className="ml-1.5 tabular-nums opacity-70">
                {counts[v.key]}
              </span>
            </>
          ),
        }))}
      />
      <AdminSearch
        action="/admin/usuarios"
        defaultValue={search}
        keep={view.key === "dima" ? {} : { vista: view.key }}
        placeholder="Buscar por nombre o correo"
      />
      <UserTable users={users} search={search} kind={view.key} />
    </>
  );
}
