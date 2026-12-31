// src/app/(app)/cv/page.tsx
// Listado de Control de Venta visible para el usuario, con búsqueda, filtros, orden, paginación y alta de CV.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { CvListExportLink } from "@/features/sales-control/components/cv-list-export-link";
import { CvListFilters } from "@/features/sales-control/components/cv-list-filters";
import { CvListTable } from "@/features/sales-control/components/cv-list-table";
import { NewCvDialog } from "@/features/sales-control/components/new-cv-dialog";
import { getCvDefaultFx } from "@/features/sales-control/queries/get-cv-default-fx";
import { getCvFormOptions } from "@/features/sales-control/queries/get-cv-form-options";
import { getCvListFilterOptions } from "@/features/sales-control/queries/get-cv-list-filter-options";
import { getLatestCvCodes } from "@/features/sales-control/queries/get-latest-cv-codes";
import { listCvPage } from "@/features/sales-control/queries/list-cv-page";
import { parseCvListParams } from "@/features/sales-control/schemas/cv-list-params";
import { canCreateCv, canListCvs } from "@/server/authz/cv-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Control de Venta" };

export default function CvListPage({ searchParams }: PageProps<"/cv">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6">
      <ModuleHeading
        title="Control de Venta"
        tour="cv-lista"
        description="Tus CV y los que puedes ver por tu rol."
        actions={
          <Suspense fallback={<Skeleton className="h-8 w-28" />}>
            <ExportAction searchParams={searchParams} />
            <NewCvAction />
          </Suspense>
        }
      />
      <Suspense fallback={null}>
        <LatestCvCodes />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-9 w-full" />}>
        <CvListFilterBar />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
        <CvListResults searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ExportAction({
  searchParams,
}: Pick<PageProps<"/cv">, "searchParams">) {
  const user = await requireUser();
  if (!canListCvs(user)) return null;
  return <CvListExportLink query={toQueryString(await searchParams)} />;
}

async function NewCvAction() {
  const user = await requireUser();
  if (!canCreateCv(user)) return null;
  const [{ cities, customers }, defaultFx] = await Promise.all([
    getCvFormOptions(),
    getCvDefaultFx(),
  ]);
  return <NewCvDialog options={{ cities, customers }} defaultFx={defaultFx} />;
}

// Guía de numeración (decisión 2026-12-07): el último código de cada ciudad en el año, aunque el CV no sea suyo.
async function LatestCvCodes() {
  const user = await requireUser();
  if (!canListCvs(user)) return null;
  const codes = await getLatestCvCodes();
  if (codes.length === 0) return null;
  return (
    <p
      className="-mt-2 text-muted-foreground text-sm"
      data-testid="latest-cv-codes"
    >
      Últimos CV creados:{" "}
      <span className="font-medium text-foreground tabular-nums">
        {codes.join(" · ")}
      </span>
    </p>
  );
}

async function CvListFilterBar() {
  const user = await requireUser();
  if (!canListCvs(user)) return null;
  return <CvListFilters options={await getCvListFilterOptions(user)} />;
}

async function CvListResults({
  searchParams,
}: Pick<PageProps<"/cv">, "searchParams">) {
  const user = await requireUser();
  if (!canListCvs(user)) notFound();
  const raw = await searchParams;
  const params = parseCvListParams(raw);
  const page = await listCvPage(user, params);
  const isFiltered = Boolean(
    params.search ||
      params.status ||
      params.cityId ||
      params.areaId ||
      params.sellerId,
  );
  return (
    <CvListTable
      page={page}
      sort={params.sort}
      query={toQueryString(raw)}
      isFiltered={isFiltered}
    />
  );
}

function toQueryString(raw: Awaited<PageProps<"/cv">["searchParams"]>): string {
  return new URLSearchParams(
    Object.entries(raw).flatMap(([k, v]) =>
      typeof v === "string" ? [[k, v]] : [],
    ),
  ).toString();
}
