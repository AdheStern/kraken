// src/app/(app)/activos/accesorios/page.tsx
// Accesorios por cantidad (cables, mouse, teclado): existencias en cada almacén y con cada persona; TI ingresa,
// entrega y registra devoluciones (AGENTS.md §2.12).
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { AccessoryMoveDialog } from "@/features/assets/components/accessory-move-dialog";
import { AssetsSectionNav } from "@/features/assets/components/assets-section-nav";
import { HoldingList } from "@/features/assets/components/holding-list";
import { getAccessoryOptions } from "@/features/assets/queries/get-accessory-options";
import { listHoldings } from "@/features/assets/queries/list-holdings";
import {
  canOperateAssets,
  canRequestAssets,
  canSeeAllAssets,
  canSeeOthersAssets,
} from "@/server/authz/asset-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Accesorios" };

export default function AccessoriesPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Link
        href="/activos"
        className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Equipos y activos
      </Link>
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <Accessories />
      </Suspense>
    </main>
  );
}

async function Accessories() {
  const user = await requireUser();
  if (!canRequestAssets(user)) notFound();
  const canOperate = canOperateAssets(user);
  const options = canOperate ? await getAccessoryOptions(user.id) : null;
  return (
    <>
      <ModuleHeading
        title="Accesorios"
        description="Cables, mouse, teclados y lo que no lleva etiqueta: se cuentan por almacén y por persona."
        actions={
          options && (
            <div className="flex flex-wrap gap-2">
              <AccessoryMoveDialog kind="DEVOLUCION" options={options} />
              <AccessoryMoveDialog kind="ASIGNACION" options={options} />
              <AccessoryMoveDialog kind="ALTA" options={options} />
            </div>
          )
        }
      />
      <AssetsSectionNav
        active="accesorios"
        seesAll={canSeeAllAssets(user)}
        seesOthers={canSeeOthersAssets(user)}
        canOperate={canOperateAssets(user)}
      />
      <HoldingList
        rows={await listHoldings(user)}
        emptyHint={
          canOperate
            ? "Registra el primer ingreso con «Ingresar»."
            : "Cuando TI te entregue un accesorio, aparecerá aquí."
        }
      />
    </>
  );
}
