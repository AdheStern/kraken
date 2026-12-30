// src/app/(app)/activos/solicitudes/page.tsx
// Solicitudes de activos: cada quien pide y sigue las suyas, el gerente decide las de su gente y TI atiende las
// aprobadas (AGENTS.md §2.12).
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { AssetsSectionNav } from "@/features/assets/components/assets-section-nav";
import { AssetRequestList } from "@/features/assets/components/requests/asset-request-list";
import { NewAssetRequestDialog } from "@/features/assets/components/requests/new-asset-request-dialog";
import { getRequestOptions } from "@/features/assets/queries/get-request-options";
import { listAssetRequests } from "@/features/assets/queries/list-asset-requests";
import {
  canOperateAssets,
  canRequestAssets,
  canSeeAllAssets,
  canSeeOthersAssets,
} from "@/server/authz/asset-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Solicitudes de activos" };

export default function AssetRequestsPage() {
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
        <Requests />
      </Suspense>
    </main>
  );
}

async function Requests() {
  const user = await requireUser();
  if (!canRequestAssets(user)) notFound();
  const [requests, options] = await Promise.all([
    listAssetRequests(user),
    getRequestOptions(user),
  ]);
  return (
    <>
      <ModuleHeading
        title="Solicitudes de activos"
        description="Pide un equipo, un reemplazo o una devolución. Lo aprueba tu gerente y TI lo entrega."
        actions={<NewAssetRequestDialog options={options} userId={user.id} />}
      />
      <AssetsSectionNav
        active="solicitudes"
        seesAll={canSeeAllAssets(user)}
        seesOthers={canSeeOthersAssets(user)}
        canOperate={canOperateAssets(user)}
      />
      <AssetRequestList requests={requests} options={options} />
    </>
  );
}
