// src/app/(app)/activos/page.tsx
// Activos con búsqueda por etiqueta, serial, equipo o persona (AGENTS.md §2.12). Cada quien ve los suyos; el
// gerente de área, también los de su gente; TI, Administración y gerencia, todos.
import { Cable, Inbox, Plus, Search, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { AssetList } from "@/features/assets/components/asset-list";
import { listAssets } from "@/features/assets/queries/list-assets";
import {
  canOperateAssets,
  canRequestAssets,
} from "@/server/authz/asset-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Activos" };

export default function AssetsPage({ searchParams }: PageProps<"/activos">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl" />}>
        <Assets searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Assets({
  searchParams,
}: Pick<PageProps<"/activos">, "searchParams">) {
  const user = await requireUser();
  if (!canRequestAssets(user)) notFound();
  const canOperate = canOperateAssets(user);
  const { q } = await searchParams;
  const search = typeof q === "string" ? q : "";
  return (
    <>
      <ModuleHeading
        title="Activos"
        description="Los equipos de uso interno: quién los tiene, qué piezas llevan y su ficha de TI."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/activos/solicitudes"
              className={buttonVariants({ variant: "outline" })}
            >
              <Inbox aria-hidden="true" />
              Solicitudes
            </Link>
            <Link
              href="/activos/accesorios"
              className={buttonVariants({ variant: "outline" })}
            >
              <Cable aria-hidden="true" />
              Accesorios
            </Link>
            {canOperate && (
              <Link
                href="/activos/taller"
                className={buttonVariants({ variant: "outline" })}
              >
                <Wrench aria-hidden="true" />
                Mesa de taller
              </Link>
            )}
            {canOperate && (
              <Link href="/activos/nuevo" className={buttonVariants()}>
                <Plus aria-hidden="true" />
                Nuevo activo
              </Link>
            )}
          </div>
        }
      />
      <search className="relative w-full max-w-md">
        <form action="/activos">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            name="q"
            type="search"
            defaultValue={search}
            placeholder="Etiqueta, serial, equipo o persona"
            aria-label="Buscar activos"
            className="h-9 pl-9"
          />
        </form>
      </search>
      <AssetList
        assets={await listAssets(user, search)}
        search={search}
        canOperate={canOperate}
      />
    </>
  );
}
