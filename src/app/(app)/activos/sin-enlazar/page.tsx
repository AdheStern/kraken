// src/app/(app)/activos/sin-enlazar/page.tsx
// Dispositivos de Intune y Entra que la sincronización no enlazó a un activo, con la última pasada arriba; TI los
// enlaza a mano (AGENTS.md §2.12). Solo TI.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { KrakenEmpty } from "@/components/brand/kraken-empty";
import { Skeleton } from "@/components/ui/skeleton";
import { AssetsSectionNav } from "@/features/assets/components/assets-section-nav";
import { DeviceSyncStatus } from "@/features/assets/components/device-link/device-sync-status";
import { SyncDevicesButton } from "@/features/assets/components/device-link/sync-devices-button";
import { UnlinkedDeviceList } from "@/features/assets/components/device-link/unlinked-device-list";
import { listUnlinkedDevices } from "@/features/assets/queries/list-unlinked-devices";
import { canSeeAllAssets } from "@/server/authz/asset-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Dispositivos sin enlazar" };

export default function UnlinkedDevicesPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <UnlinkedDevices />
      </Suspense>
    </main>
  );
}

async function UnlinkedDevices() {
  const user = await requireUser();
  const page = await listUnlinkedDevices(user);
  if (!page) notFound();
  return (
    <>
      <ModuleHeading
        title="Dispositivos sin enlazar"
        description="Equipos de Intune o Entra que la sincronización no pudo enlazar a un activo. Enlázalos una vez; desde ahí se siguen por su id."
        actions={<SyncDevicesButton />}
      />
      <AssetsSectionNav
        active="sin-enlazar"
        seesAll={canSeeAllAssets(user)}
        canOperate
      />
      {page.lastSync ? (
        <>
          <DeviceSyncStatus sync={page.lastSync} />
          <UnlinkedDeviceList devices={page.devices} assets={page.assets} />
        </>
      ) : (
        <KrakenEmpty title="Aún no hay sincronización.">
          Corre la primera con «Sincronizar ahora» o espera a la de las 03:00.
          Necesita el registro de app de dispositivos (lo crea DIMASOFT).
        </KrakenEmpty>
      )}
    </>
  );
}
