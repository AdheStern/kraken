// src/app/(app)/admin/almacenes-activos/page.tsx
// Almacenes de activos: uno general por ciudad, el de reparación y el de tránsito (AGENTS.md §2.12). Solo para el
// administrador del sistema.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminBackLink } from "@/features/admin/components/admin-back-link";
import { AssetWarehousesPanel } from "@/features/assets/components/catalog/asset-warehouses-panel";
import { getAssetCatalogs } from "@/features/assets/queries/get-asset-catalogs";
import { canManageSystem } from "@/server/authz/admin-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Almacenes de activos" };

export default function AssetWarehousesAdminPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6">
      <AdminBackLink />
      <ModuleHeading
        title="Almacenes de activos"
        description="Donde están los equipos de uso interno que no tiene nadie. Cada ciudad tiene uno general; los traspasos pasan por tránsito."
      />
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <Warehouses />
      </Suspense>
    </main>
  );
}

async function Warehouses() {
  const user = await requireUser();
  if (!canManageSystem(user)) notFound();
  const { warehouses, cities } = await getAssetCatalogs();
  return <AssetWarehousesPanel warehouses={warehouses} cities={cities} />;
}
