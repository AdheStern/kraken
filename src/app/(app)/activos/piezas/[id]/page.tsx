// src/app/(app)/activos/piezas/[id]/page.tsx
// Recorrido de una pieza (RAM, disco, procesador…): el diagrama de carriles y la lista de sus tramos con fecha y
// motivo (AGENTS.md §2.12). Lo ve quien ve la pieza; los pasos por equipos ajenos no aparecen (regla 7).
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { PieceTrajectoryLanes } from "@/features/assets/components/piece-trajectory-lanes";
import { getComponentTrajectory } from "@/features/assets/queries/get-component-trajectory";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Recorrido de una pieza" };

const WHEN = new Intl.DateTimeFormat("es-BO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/La_Paz",
});

export default function PiecePage({
  params,
}: PageProps<"/activos/piezas/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Link
        href="/activos"
        className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Activos
      </Link>
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl" />}>
        <Piece params={params} />
      </Suspense>
    </main>
  );
}

async function Piece({
  params,
}: Pick<PageProps<"/activos/piezas/[id]">, "params">) {
  const user = await requireUser();
  const piece = await getComponentTrajectory(user, (await params).id);
  if (!piece) notFound();
  const now = new Date().toISOString();
  const places = new Set(piece.segments.map((s) => s.placeId)).size;
  return (
    <>
      <ModuleHeading
        title={piece.label}
        description={`${piece.serial ? `S/N ${piece.serial} · ` : ""}Pasó por ${places} ${places === 1 ? "lugar" : "lugares"}.`}
      />
      <section
        className="kr-surface rounded-xl p-4 sm:p-6"
        aria-label="Recorrido"
      >
        <PieceTrajectoryLanes segments={piece.segments} now={now} />
      </section>
      <section className="kr-solid rounded-xl" aria-labelledby="tramos">
        <h2 id="tramos" className="px-4 pt-4 text-sm font-medium">
          Tramos
        </h2>
        <ol className="divide-y divide-border/60">
          {[...piece.segments].reverse().map((s) => (
            <li
              key={`${s.placeId}-${s.from}`}
              className="grid gap-0.5 px-4 py-3 text-sm sm:grid-cols-[12rem_1fr]"
            >
              {s.kind === "ASSET" ? (
                <Link
                  href={`/activos/${s.placeId}`}
                  className="font-mono text-xs underline-offset-4 hover:underline"
                >
                  {s.placeName}
                </Link>
              ) : (
                <span className="text-muted-foreground">{s.placeName}</span>
              )}
              <span className="text-muted-foreground">
                {WHEN.format(new Date(s.from))} →{" "}
                {s.until ? WHEN.format(new Date(s.until)) : "hoy"}
                {s.reason && ` · «${s.reason}»`}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
