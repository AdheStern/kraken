// src/app/(app)/activos/[id]/page.tsx
// Ficha de un activo: anatomía con sus piezas, ficha de TI, datos del equipo e historial (AGENTS.md §2.12).
// Lo ve quien lo ve en el listado (scopeAssetQuery); el costo de compra, solo quien ve costos.
import { ArrowLeft, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  canDeliverCondition,
  needsDeliveryWarning,
} from "@/domain/assets/asset-condition";
import { AssetAnatomy } from "@/features/assets/components/asset-anatomy";
import { AssetFacts } from "@/features/assets/components/asset-facts";
import { ASSET_STATUS_LABELS } from "@/features/assets/components/asset-labels";
import { AssetTimeline } from "@/features/assets/components/asset-timeline";
import { AssignAssetDialog } from "@/features/assets/components/assign-asset-dialog";
import { ChangeConditionDialog } from "@/features/assets/components/change-condition-dialog";
import { ChangeTagDialog } from "@/features/assets/components/change-tag-dialog";
import { ConditionBadge } from "@/features/assets/components/condition-badge";
import { ConfirmReceiptBanner } from "@/features/assets/components/confirm-receipt-banner";
import { RequestDisposalDialog } from "@/features/assets/components/disposals/request-disposal-dialog";
import { EditItProfileDialog } from "@/features/assets/components/edit-it-profile-dialog";
import { EditPurchaseDialog } from "@/features/assets/components/edit-purchase-dialog";
import { ItProfileCard } from "@/features/assets/components/it-profile-card";
import { ReturnAssetDialog } from "@/features/assets/components/return-asset-dialog";
import { getAssetDetail } from "@/features/assets/queries/get-asset-detail";
import { getAssignmentOptions } from "@/features/assets/queries/get-assignment-options";
import type { AssetDetail } from "@/features/assets/types";
import {
  canEditAssetCosts,
  canOperateAssets,
} from "@/server/authz/asset-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Activo" };

export default function AssetPage({ params }: PageProps<"/activos/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Link
        href="/activos"
        className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Equipos y activos
      </Link>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <Asset params={params} />
      </Suspense>
    </main>
  );
}

async function Asset({ params }: Pick<PageProps<"/activos/[id]">, "params">) {
  const user = await requireUser();
  const asset = await getAssetDetail(user, (await params).id);
  if (!asset) notFound();
  const title = [asset.categoryName, asset.description]
    .filter(Boolean)
    .join(" · ");
  return (
    <>
      <ModuleHeading
        title={`${asset.tag} · ${asset.itProfile?.hostname ?? title}`}
        description={`${asset.itProfile?.hostname ? `${title}. ` : ""}${
          asset.isAssigned
            ? `Lo tiene ${asset.placeLabel}.`
            : `Está en ${asset.placeLabel}.`
        }`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{ASSET_STATUS_LABELS[asset.status]}</Badge>
            <ConditionBadge condition={asset.condition} />
            {canOperateAssets(user) && asset.status !== "BAJA" && (
              <>
                <ChangeTagDialog assetId={asset.id} tag={asset.tag} />
                <ChangeConditionDialog
                  target={{ assetId: asset.id }}
                  label={asset.tag}
                  current={asset.condition}
                />
              </>
            )}
            {canOperateAssets(user) && <TiActions asset={asset} />}
            {canOperateAssets(user) && asset.slots.length > 0 && (
              <Link
                href={`/activos/taller?a=${asset.id}`}
                className={buttonVariants({ size: "sm", variant: "outline" })}
              >
                <Wrench aria-hidden="true" />
                Cambiar piezas
              </Link>
            )}
          </div>
        }
      />
      {asset.custodianId === user.id && !asset.isReceiptConfirmed && (
        <ConfirmReceiptBanner assetId={asset.id} tag={asset.tag} />
      )}
      <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
        <div className="grid content-start gap-5">
          {asset.slots.length > 0 && (
            <section
              className="kr-surface rounded-xl p-4 sm:p-6"
              aria-label="Piezas"
            >
              <AssetAnatomy
                tag={asset.tag}
                title={title}
                hostname={asset.itProfile?.hostname ?? null}
                configuration={asset.configuration}
                slots={asset.slots}
              />
            </section>
          )}
          <AssetTimeline events={asset.timeline} />
        </div>
        <div className="grid content-start gap-5">
          {asset.itProfile && (
            <ItProfileCard
              profile={asset.itProfile}
              sync={asset.itSync}
              action={
                canOperateAssets(user) &&
                asset.status !== "BAJA" && (
                  <EditItProfileDialog
                    assetId={asset.id}
                    tag={asset.tag}
                    profile={asset.itProfile}
                    source={asset.itSync?.source ?? "MANUAL"}
                  />
                )
              }
            />
          )}
          <AssetFacts
            asset={asset}
            action={
              canEditAssetCosts(user) && <EditPurchaseDialog asset={asset} />
            }
          />
        </div>
      </div>
    </>
  );
}

// Entregar o pedir la baja desde el almacén general, o registrar la devolución; en tránsito, reparación o baja no
// hay acción.
async function TiActions({ asset }: { asset: AssetDetail }) {
  if (asset.status !== "EN_ALMACEN" && asset.status !== "ASIGNADO") return null;
  const options = await getAssignmentOptions();
  if (asset.status === "EN_ALMACEN")
    return (
      <>
        <RequestDisposalDialog assetId={asset.id} tag={asset.tag} />
        {canDeliverCondition(asset.condition) && (
          <AssignAssetDialog
            assetId={asset.id}
            tag={asset.tag}
            people={options.people}
            warning={
              needsDeliveryWarning(asset.condition)
                ? "Este equipo tiene daño grave. Entrégalo solo si la persona lo sabe y puede usarlo así."
                : null
            }
          />
        )}
      </>
    );
  const home = options.warehouses.find(
    (w) => w.cityId === asset.custodianCityId,
  );
  return (
    <ReturnAssetDialog
      assetId={asset.id}
      tag={asset.tag}
      holderName={asset.placeLabel}
      warehouses={options.warehouses}
      defaultWarehouseId={home?.id ?? null}
    />
  );
}
