// src/app/(app)/activos/page.tsx
// Activos con búsqueda por etiqueta, serial, equipo o persona (AGENTS.md §2.12). Cada quien ve los suyos; el
// gerente de área, también los de su gente; TI, Administración y gerencia, todos.
import { FileSpreadsheet, Plus, ScanLine, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { AssetList } from "@/features/assets/components/asset-list";
import { AssetScanSearch } from "@/features/assets/components/asset-scan-search";
import { AssetsSectionNav } from "@/features/assets/components/assets-section-nav";
import { listAssets } from "@/features/assets/queries/list-assets";
import {
  canOperateAssets,
  canRequestAssets,
  canSeeAllAssets,
  canSeeOthersAssets,
} from "@/server/authz/asset-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Equipos y activos" };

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
        title="Equipos y activos"
        description="Los equipos de uso interno: quién los tiene, qué piezas llevan y su ficha de TI."
        actions={
          canOperate && (
            <div className="flex flex-wrap gap-2">
              <Link
                href="/activos/carga"
                className={buttonVariants({ variant: "outline" })}
              >
                <FileSpreadsheet aria-hidden="true" />
                Cargar desde Excel
              </Link>
              <Link
                href="/activos/ingreso"
                className={buttonVariants({ variant: "outline" })}
              >
                <ScanLine aria-hidden="true" />
                Ingreso con escáner
              </Link>
              <Link href="/activos/nuevo" className={buttonVariants()}>
                <Plus aria-hidden="true" />
                Nuevo activo
              </Link>
            </div>
          )
        }
      />
      <AssetsSectionNav
        active="equipos"
        seesAll={canSeeAllAssets(user)}
        seesOthers={canSeeOthersAssets(user)}
        canOperate={canOperate}
      />
      <div className="flex w-full max-w-md items-center gap-2">
        <search className="relative flex-1">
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
        <AssetScanSearch />
      </div>
      <AssetList
        assets={await listAssets(user, search)}
        search={search}
        canOperate={canOperate}
      />
    </>
  );
}
