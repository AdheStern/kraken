// src/app/(app)/activos/carga/page.tsx
// Carga inicial de equipos pegada desde Excel (AGENTS.md §2.12). Solo TI.
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { AssetImportEditor } from "@/features/assets/components/asset-import-editor";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Carga de equipos" };

export default function AssetImportPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Link
        href="/activos"
        className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Equipos y activos
      </Link>
      <ModuleHeading
        title="Carga de equipos desde Excel"
        description="Para el inventario inicial: cada fila entra al almacén general de su ciudad con su etiqueta y, si lleva correo, queda entregada a esa persona."
      />
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <Import />
      </Suspense>
    </main>
  );
}

async function Import() {
  const user = await requireUser();
  if (!canOperateAssets(user)) notFound();
  return <AssetImportEditor />;
}
