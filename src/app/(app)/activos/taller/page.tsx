// src/app/(app)/activos/taller/page.tsx
// Mesa de taller: intercambio de piezas entre equipos y almacenes en una sola operación (AGENTS.md §2.12).
// Solo TI.
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { WorkshopPickers } from "@/features/assets/components/workshop/workshop-pickers";
import { WorkshopTable } from "@/features/assets/components/workshop/workshop-table";
import { getWorkshopBoard } from "@/features/assets/queries/get-workshop-board";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Mesa de taller" };

const UUID = /^[0-9a-f-]{36}$/i;

export default function WorkshopPage({
  searchParams,
}: PageProps<"/activos/taller">) {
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
        title="Mesa de taller"
        description="Elige dos equipos y, si hace falta, un almacén. Arrastra las piezas, o tócalas y elige su destino; se guarda todo junto."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <Workshop searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Workshop({
  searchParams,
}: Pick<PageProps<"/activos/taller">, "searchParams">) {
  const user = await requireUser();
  if (!canOperateAssets(user)) notFound();
  const params = await searchParams;
  const pick = (key: string) => {
    const value = params[key];
    return typeof value === "string" && UUID.test(value) ? value : null;
  };
  const assetIds = [
    ...new Set(
      [pick("a"), pick("b")].filter((id): id is string => id !== null),
    ),
  ];
  const board = await getWorkshopBoard(user, assetIds, pick("w"));
  return (
    <>
      <WorkshopPickers
        assetOptions={board.assetOptions}
        warehouseOptions={board.warehouseOptions}
      />
      {board.assets.length === 0 && !board.tray ? (
        <p className="kr-surface rounded-xl p-6 text-sm text-muted-foreground">
          Elige al menos un equipo para ver sus piezas.
        </p>
      ) : (
        // POR QUÉ: la key reinicia la mesa al cambiar de equipos o tras guardar (las piezas cambiaron de lugar).
        <WorkshopTable
          key={
            JSON.stringify(board.assets.map((a) => a.pieces)) +
            (board.tray?.pieces.length ?? "")
          }
          board={board}
        />
      )}
    </>
  );
}
