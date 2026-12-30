// src/app/(app)/activos/mios/page.tsx
// «Mis activos»: los equipos y accesorios que tiene a su cargo quien, por su rol, ve también los de otros
// (TI, gerencia, Administración, gerente de área; AGENTS.md §2.12). Para el resto, «Equipos» ya es lo suyo.
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { AssetList } from "@/features/assets/components/asset-list";
import { AssetsSectionNav } from "@/features/assets/components/assets-section-nav";
import { HoldingList } from "@/features/assets/components/holding-list";
import { listAssets } from "@/features/assets/queries/list-assets";
import { listHoldings } from "@/features/assets/queries/list-holdings";
import {
  canOperateAssets,
  canRequestAssets,
  canSeeAllAssets,
  canSeeOthersAssets,
} from "@/server/authz/asset-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Mis activos" };

export default function MyAssetsPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl" />}>
        <MyAssets />
      </Suspense>
    </main>
  );
}

async function MyAssets() {
  const user = await requireUser();
  if (!canRequestAssets(user)) notFound();
  if (!canSeeOthersAssets(user)) redirect("/activos");
  const [assets, holdings] = await Promise.all([
    listAssets(user, "", true),
    listHoldings(user, true),
  ]);
  return (
    <>
      <ModuleHeading
        title="Equipos y activos"
        description="Los equipos de uso interno: quién los tiene, qué piezas llevan y su ficha de TI."
      />
      <AssetsSectionNav
        active="mios"
        seesAll={canSeeAllAssets(user)}
        canOperate={canOperateAssets(user)}
        seesOthers
      />
      <section aria-labelledby="my-equipment" className="grid gap-3">
        <h2 id="my-equipment" className="text-sm font-medium">
          Equipos a tu cargo
        </h2>
        <AssetList assets={assets} search="" canOperate={false} />
      </section>
      <section aria-labelledby="my-accessories" className="grid gap-3">
        <h2 id="my-accessories" className="text-sm font-medium">
          Accesorios a tu cargo
        </h2>
        <HoldingList
          rows={holdings}
          emptyHint="Cuando TI te entregue un cable, mouse u otro accesorio, aparecerá aquí."
        />
      </section>
    </>
  );
}
