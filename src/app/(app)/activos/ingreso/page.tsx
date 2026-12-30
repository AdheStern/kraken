// src/app/(app)/activos/ingreso/page.tsx
// Ingreso de varios activos iguales escaneando sus seriales (AGENTS.md §2.12, decisión 2026-12-28). Solo TI.
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { FreshAfterCreate } from "@/components/forms/fresh-after-create";
import { Skeleton } from "@/components/ui/skeleton";
import { AssetIntakeForm } from "@/features/assets/components/intake/asset-intake-form";
import { getAssetFormOptions } from "@/features/assets/queries/get-asset-form-options";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Ingreso de activos" };

export default function AssetIntakePage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Link
        href="/activos"
        className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Equipos y activos
      </Link>
      <ModuleHeading
        title="Ingreso de activos"
        description="Llena una vez los datos del modelo y escanea el serial de cada equipo: entran al almacén de activos de su ciudad, cada uno con su etiqueta DIMA."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <Intake />
      </Suspense>
    </main>
  );
}

async function Intake() {
  if (!canOperateAssets(await requireUser())) notFound();
  const options = await getAssetFormOptions();
  // POR QUÉ: un equipo con ranuras (laptop, desktop) entra con sus piezas, una por una, en «Nuevo activo».
  const categories = options.categories.filter((c) => c.slots.length === 0);
  return (
    <FreshAfterCreate>
      <AssetIntakeForm options={{ ...options, categories }} />
    </FreshAfterCreate>
  );
}
