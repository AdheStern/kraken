// src/app/(app)/cv/[id]/page.tsx
// Editor de un CV: encabezado con versión y acciones, aprobaciones, cabecera plegable, líneas, leasing e
// historial. `?v=` muestra una versión anterior en solo lectura (AGENTS.md §2.3 y §5, Editor de CV).

import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { NodeMark } from "@/components/app-shell/node-mark";
import { Skeleton } from "@/components/ui/skeleton";
import { PageTour } from "@/features/help/components/page-tour";
import { getVersionBagEffects } from "@/features/hours/queries/get-version-bag-effects";
import { StockEffectsNote } from "@/features/inventory/components/stock-effects-note";
import { getVersionStockEffects } from "@/features/inventory/queries/get-version-stock-effects";
import { CvAttachmentsPanel } from "@/features/sales-control/components/attachments/cv-attachments-panel";
import { CvHoursView } from "@/features/sales-control/components/cv-hours-view";
import { CvStatusBadge } from "@/features/sales-control/components/cv-status-badge";
import { CvHeaderForm } from "@/features/sales-control/components/header/cv-header-form";
import { CvLeasingEditor } from "@/features/sales-control/components/leasing/cv-leasing-editor";
import { CvLinesEditor } from "@/features/sales-control/components/lines/cv-lines-editor";
import { OpeningBalanceBadge } from "@/features/sales-control/components/opening-balance-badge";
import { ApprovalPanel } from "@/features/sales-control/components/versions/approval-panel";
import { BagEffectsNote } from "@/features/sales-control/components/versions/bag-effects-note";
import { CvVersionBar } from "@/features/sales-control/components/versions/cv-version-bar";
import type { RenewableLine } from "@/features/sales-control/components/versions/renew-cv-dialog";
import { VersionHistory } from "@/features/sales-control/components/versions/version-history";
import { getCvAttachments } from "@/features/sales-control/queries/get-cv-attachments";
import { getCvContactOptions } from "@/features/sales-control/queries/get-cv-contact-options";
import { getCvEditor } from "@/features/sales-control/queries/get-cv-editor";
import { getCvFormOptions } from "@/features/sales-control/queries/get-cv-form-options";
import { getCvGridOptions } from "@/features/sales-control/queries/get-cv-grid-options";
import { getCvHoursView } from "@/features/sales-control/queries/get-cv-hours-view";
import { getCvLeasing } from "@/features/sales-control/queries/get-cv-leasing";
import {
  type CvLinesDraft,
  getCvLines,
} from "@/features/sales-control/queries/get-cv-lines";
import { getCvNewContact } from "@/features/sales-control/queries/get-cv-new-contact";
import { getCvStockCosts } from "@/features/sales-control/queries/get-cv-stock-costs";
import type { CvEditorData } from "@/features/sales-control/types";
import { canCreateCv } from "@/server/authz/cv-permissions";
import { getDecimalParameter } from "@/server/parameters";
import { requireUser } from "@/server/session";

// POR QUÉ: cache() comparte las lecturas entre el título de la pestaña y la página.
const loadCvEditor = cache(getCvEditor);
const loadCvHoursView = cache(getCvHoursView);

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/cv/[id]">): Promise<Metadata> {
  const [{ id }, { v }] = await Promise.all([params, searchParams]);
  const user = await requireUser();
  const editor = await loadCvEditor(user, id, toVersionNumber(v));
  const label =
    editor?.header.versionLabel ?? (await loadCvHoursView(user, id))?.label;
  return { title: label ?? "Control de Venta" };
}

// [CONFIRMAR] respaldo si el parámetro no está cargado (AGENTS.md §14, F1).
const FX_DEVIATION_FALLBACK_PCT = "2";
const GG_THRESHOLD_FALLBACK_USD = "50000.00";

export default function CvEditorPage({
  params,
  searchParams,
}: PageProps<"/cv/[id]">) {
  return (
    <main className="kr-readable mx-auto flex w-full max-w-[1720px] flex-col gap-5 px-4 py-6 sm:px-6">
      <Link
        href="/cv"
        className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Control de Venta
      </Link>
      <Suspense fallback={<EditorSkeleton />}>
        <CvEditor params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function CvEditor({
  params,
  searchParams,
}: Pick<PageProps<"/cv/[id]">, "params" | "searchParams">) {
  const [{ id }, { v, renovar }] = await Promise.all([params, searchParams]);
  const user = await requireUser();
  const editor = await loadCvEditor(user, id, toVersionNumber(v));
  if (!editor) {
    // REGLA: el ingeniero ve la cabecera y las horas de los CV de sus tickets, nunca el editor (§2.9).
    const hoursView = await loadCvHoursView(user, id);
    if (!hoursView) notFound();
    return <CvHoursView cv={hoursView} />;
  }
  const { header } = editor;
  const [
    options,
    contacts,
    newContact,
    gridOptions,
    lines,
    leasing,
    maxFxDeviationPct,
    thresholdUsd,
    bagEffects,
    stockEffects,
    attachments,
    stockCosts,
  ] = await Promise.all([
    getCvFormOptions(),
    editor.canEditHeader ? getCvContactOptions(header.customerId) : [],
    editor.canEditHeader
      ? getCvNewContact(user, header.versionId, header.customerId)
      : null,
    getCvGridOptions(header.customerId),
    getCvLines(header.versionId, editor.canSeeCosts),
    getCvLeasing(header.versionId, editor.canSeeCosts),
    getDecimalParameter("fx.desvio_max_pct", FX_DEVIATION_FALLBACK_PCT),
    getDecimalParameter("cv.umbral_gg_usd", GG_THRESHOLD_FALLBACK_USD),
    // REGLA: el aviso solo aplica al borrador que se puede enviar; lo aprobado ya movió sus bolsas (§2.4).
    header.status === "BORRADOR" && editor.canEdit
      ? getVersionBagEffects(header.versionId)
      : null,
    header.status === "BORRADOR" && editor.canEdit
      ? getVersionStockEffects(header.versionId)
      : null,
    getCvAttachments(user, header.cvId),
    // REGLA: el costo de inventario se propone solo a quien edita el borrador y ve sus costos (regla 12).
    editor.canEdit && editor.canSeeCosts && !header.isOpeningBalance
      ? getCvStockCosts(user, header.cvId)
      : {},
  ]);

  return (
    <>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <NodeMark />
        <h1 className="text-2xl font-semibold tracking-[-0.02em] tabular-nums">
          {header.versionLabel}
        </h1>
        <CvStatusBadge status={header.status} />
        {header.isOpeningBalance && <OpeningBalanceBadge />}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <PageTour id="cv-editor" />
          <CvVersionBar
            editor={editor}
            canDuplicate={canCreateCv(user)}
            renewable={
              header.status === "APROBADA" ? renewableLines(lines.lines) : []
            }
            openRenewal={renovar === "1"}
          />
        </div>
        <p className="basis-full text-sm text-muted-foreground">
          {header.title} · {header.customerName} · {header.cityName}
        </p>
        {!editor.canEdit && !editor.canEditPostSale && (
          <p className="basis-full text-sm text-muted-foreground">
            Solo lectura: {readOnlyReason(editor)}
            {editor.canEditHeader &&
              (editor.fxLocked
                ? " Puedes corregir la cabecera, salvo el TC de costo y el de venta."
                : " Puedes corregir la cabecera y ajustar el TC.")}
          </p>
        )}
      </header>
      {bagEffects && <BagEffectsNote effects={bagEffects} />}
      {stockEffects && <StockEffectsNote effects={stockEffects} />}
      <ApprovalPanel approvals={editor.approvals} />
      <CvHeaderForm
        header={header}
        options={options}
        contacts={contacts}
        newContact={newContact}
        canEdit={editor.canEditHeader}
        fxLocked={editor.fxLocked}
        maxFxDeviationPct={maxFxDeviationPct}
        defaultOpen={lines.lines.length === 0}
      />
      <CvLinesEditor
        key={header.revision}
        versionId={header.versionId}
        initial={lines}
        options={gridOptions}
        stockCosts={stockCosts}
        fxRates={{
          costFxRate: header.costFxRate,
          saleFxRate: header.saleFxRate,
        }}
        thresholdUsd={thresholdUsd}
        canEdit={editor.canEdit}
        canSubmit={editor.canManage}
        rights={{
          canEditPostSale: editor.canEditPostSale,
          canEditWithholdings: editor.canEditWithholdings,
          canEditActivation: editor.canEditActivation,
          canEditLineMarks: editor.canEditLineMarks,
          canEditBilling: editor.canEditBilling,
        }}
        canSeeCosts={editor.canSeeCosts}
        isOpeningBalance={header.isOpeningBalance}
        finalPrice={editor.finalPrice}
      />
      {editor.canSeeCosts && (
        <CvLeasingEditor
          // POR QUÉ: guardar leasing no cambia la revisión de la versión; se remonta con los ids guardados.
          key={leasing.map((line) => line.id).join(",")}
          versionId={header.versionId}
          initial={leasing}
          options={gridOptions}
          canEdit={editor.canEdit}
          canEditPostSale={editor.canEditPostSale}
        />
      )}
      {attachments && (
        <CvAttachmentsPanel cvId={header.cvId} attachments={attachments} />
      )}
      <VersionHistory
        cvId={header.cvId}
        versions={editor.versions}
        current={editor.versionNumber}
      />
    </>
  );
}

function readOnlyReason(editor: CvEditorData): string {
  if (!editor.isLatest)
    return "es una versión anterior; abre la más reciente para trabajar.";
  if (editor.header.status === "EN_APROBACION")
    return "la versión está en aprobación y no se puede editar.";
  if (editor.header.status !== "BORRADOR")
    return "la versión ya no está en borrador. Para cambiarla, crea una versión nueva.";
  return "no eres comercial de este CV.";
}

function EditorSkeleton() {
  return (
    <div className="grid gap-4">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-96" />
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  );
}

function toVersionNumber(v: string | string[] | undefined): number | undefined {
  return Number.isInteger(Number(v)) ? Number(v) : undefined;
}

function renewableLines(lines: CvLinesDraft["lines"]): RenewableLine[] {
  return lines.flatMap((line) =>
    line.kind === "ITEM" && line.id && line.coverageEnd
      ? [
          {
            id: line.id,
            description: line.description,
            coverageStart: line.coverageStart,
            coverageEnd: line.coverageEnd,
          },
        ]
      : [],
  );
}
