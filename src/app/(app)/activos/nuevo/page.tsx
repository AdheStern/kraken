// src/app/(app)/activos/nuevo/page.tsx
// Alta de un activo con su ficha de TI y sus piezas (AGENTS.md §2.12). Solo TI.
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { FreshAfterCreate } from "@/components/forms/fresh-after-create";
import { Skeleton } from "@/components/ui/skeleton";
import { NewAssetForm } from "@/features/assets/components/new-asset-form";
import { getAssetFormOptions } from "@/features/assets/queries/get-asset-form-options";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Nuevo activo" };

export default function NewAssetPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Link
        href="/activos"
        className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Equipos y activos
      </Link>
      <ModuleHeading
        title="Nuevo activo"
        description="Entra al almacén general de su ciudad con la siguiente etiqueta DIMA; después se asigna a una persona."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <NewAsset />
      </Suspense>
    </main>
  );
}

async function NewAsset() {
  const user = await requireUser();
  if (!canOperateAssets(user)) notFound();
  return (
    <section className="kr-surface rounded-xl p-4 sm:p-6">
      <FreshAfterCreate>
        <NewAssetForm options={await getAssetFormOptions()} />
      </FreshAfterCreate>
    </section>
  );
}
