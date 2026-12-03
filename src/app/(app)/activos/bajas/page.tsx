// src/app/(app)/activos/bajas/page.tsx
// Bajas de activos: las pide TI desde la ficha de un equipo y las aprueba solo Administración (AGENTS.md §2.12,
// decisión 2026-12-03). Las ven quienes ven todos los activos.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { AssetsSectionNav } from "@/features/assets/components/assets-section-nav";
import { DisposalList } from "@/features/assets/components/disposals/disposal-list";
import { listAssetDisposals } from "@/features/assets/queries/list-transfers-disposals";
import {
  canOperateAssets,
  canSeeAllAssets,
} from "@/server/authz/asset-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Bajas de activos" };

export default function AssetDisposalsPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <Disposals />
      </Suspense>
    </main>
  );
}

async function Disposals() {
  const user = await requireUser();
  if (!canSeeAllAssets(user)) notFound();
  return (
    <>
      <ModuleHeading
        title="Bajas de activos"
        description="TI pide la baja de un equipo en almacén; Administración la aprueba o la rechaza con motivo."
      />
      <AssetsSectionNav
        active="bajas"
        seesAll
        canOperate={canOperateAssets(user)}
      />
      <DisposalList disposals={await listAssetDisposals(user)} />
    </>
  );
}
