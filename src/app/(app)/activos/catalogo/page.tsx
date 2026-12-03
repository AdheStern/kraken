// src/app/(app)/activos/catalogo/page.tsx
// Catálogo de activos para TI: tipos de equipo con sus ranuras y tipos de pieza (AGENTS.md §2.12, decisión
// 2026-12-03: las ranuras son el máximo por tipo de equipo y las ajusta TI).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { AssetsSectionNav } from "@/features/assets/components/assets-section-nav";
import { CategoryEditor } from "@/features/assets/components/catalog/category-editor";
import { ComponentTypesPanel } from "@/features/assets/components/catalog/component-types-panel";
import { getAssetCatalogs } from "@/features/assets/queries/get-asset-catalogs";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Catálogo de activos" };

export default function AssetCatalogPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <Catalog />
      </Suspense>
    </main>
  );
}

async function Catalog() {
  const user = await requireUser();
  if (!canOperateAssets(user)) notFound();
  const { categories, componentTypes } = await getAssetCatalogs();
  return (
    <>
      <ModuleHeading
        title="Catálogo de activos"
        description="Qué tipos de equipo hay, cuántas piezas de cada clase admiten y qué se cuenta por cantidad."
      />
      <AssetsSectionNav active="catalogo" seesAll canOperate />
      <div className="grid gap-4 md:grid-cols-2">
        {categories.map((c) => (
          <section
            key={c.id}
            className="kr-solid rounded-xl p-4"
            aria-label={c.name}
          >
            <p className="mb-2 text-xs text-muted-foreground">
              {c.assetCount} {c.assetCount === 1 ? "equipo" : "equipos"} de este
              tipo
            </p>
            <CategoryEditor category={c} types={componentTypes} />
          </section>
        ))}
        <section
          className="kr-surface rounded-xl p-4"
          aria-label="Nuevo tipo de equipo"
        >
          <p className="mb-2 text-sm font-medium">Nuevo tipo de equipo</p>
          <CategoryEditor category={null} types={componentTypes} />
        </section>
      </div>
      <ComponentTypesPanel types={componentTypes} />
    </>
  );
}
