// src/app/(app)/tableros/activos/page.tsx
// Tablero de activos: una foto de hoy del parque de equipos de uso interno (AGENTS.md §2.12, §6). Sin periodo ni
// área: cuenta lo que hay ahora. Para quienes ven todos los activos.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { AssetsBoard } from "@/features/dashboards/components/assets-board";
import { BoardTabs } from "@/features/dashboards/components/board-tabs";
import { getAssetsDashboard } from "@/features/dashboards/queries/get-assets-dashboard";
import { visibleBoards } from "@/features/dashboards/queries/load-dashboard-context";
import { canSeeAssetsDashboard } from "@/server/authz/dashboard-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Tablero de activos" };

export default function AssetsBoardPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <Board />
      </Suspense>
    </main>
  );
}

async function Board() {
  const user = await requireUser();
  if (!canSeeAssetsDashboard(user)) notFound();
  return (
    <>
      <ModuleHeading
        title="Tablero de activos"
        description="Cuántos equipos hay, quién los tiene y qué pide atención hoy: dominio, cifrado, garantías y lo pendiente."
      />
      <BoardTabs boards={visibleBoards(user)} active="activos" query="" />
      <AssetsBoard board={await getAssetsDashboard(user)} />
    </>
  );
}
