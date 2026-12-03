// src/app/(app)/activos/traspasos/page.tsx
// Traspasos entre almacenes de activos: TI envía equipos y piezas sueltas y recibe en el destino (AGENTS.md §2.12).
// Los ven quienes ven todos los activos.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { AssetsSectionNav } from "@/features/assets/components/assets-section-nav";
import { NewTransferDialog } from "@/features/assets/components/transfers/new-transfer-dialog";
import { TransferList } from "@/features/assets/components/transfers/transfer-list";
import { getTransferOptions } from "@/features/assets/queries/get-transfer-options";
import { listAssetTransfers } from "@/features/assets/queries/list-transfers-disposals";
import {
  canOperateAssets,
  canSeeAllAssets,
} from "@/server/authz/asset-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Traspasos de activos" };

export default function AssetTransfersPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <Transfers />
      </Suspense>
    </main>
  );
}

async function Transfers() {
  const user = await requireUser();
  if (!canSeeAllAssets(user)) notFound();
  const canOperate = canOperateAssets(user);
  const [transfers, options] = await Promise.all([
    listAssetTransfers(user),
    canOperate ? getTransferOptions() : Promise.resolve(null),
  ]);
  return (
    <>
      <ModuleHeading
        title="Traspasos de activos"
        description="Lo que va de un almacén a otro pasa por tránsito hasta que el destino lo recibe."
        actions={options && <NewTransferDialog options={options} />}
      />
      <AssetsSectionNav active="traspasos" seesAll canOperate={canOperate} />
      <TransferList transfers={transfers} canOperate={canOperate} />
    </>
  );
}
