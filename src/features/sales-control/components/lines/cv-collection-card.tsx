// src/features/sales-control/components/lines/cv-collection-card.tsx
// Cobro de las líneas en el panel de totales: anillo con el % de ítems cobrados, cuántos faltan y, para quien lleva la
// facturación, «Cobrar» por todo el CV, lote, tecnología, proveedor o área (AGENTS.md §2.1, decisión 2026-12-02).
"use client";

import type { Dispatch } from "react";
import { CountUp } from "@/components/motion/count-up";
import { ProgressRing } from "@/components/progress-ring";
import { numberItems } from "@/domain/sales-control/number-items";
import { parseItemSelection } from "@/domain/sales-control/parse-item-selection";
import { summarizeCollection } from "../../billing-summary";
import { markCollected } from "../../mark-collected";
import type { CvGridOptions, Option } from "../../types";
import {
  CollectPopover,
  type ItemsResolution,
  NO_GROUP,
  type ScopeChoices,
} from "./collect-popover";
import type { LinesNoticeValue } from "./lines-notice";
import type { LinesAction, LinesState } from "./use-cv-lines-state";

type Props = {
  state: LinesState;
  options: CvGridOptions;
  canCollect: boolean;
  dispatch: Dispatch<LinesAction>;
  onNotice: (notice: LinesNoticeValue) => void;
};

export function CvCollectionCard(props: Props) {
  const { state, canCollect } = props;
  const summary = summarizeCollection(state.lines);
  // POR QUÉ: a quien no factura, un 0 % en un CV sin cobros no le dice nada.
  if (summary.items === 0 || (!canCollect && summary.collected === 0))
    return null;
  const isDone = summary.pending === 0;

  return (
    <section
      aria-label="Cobro de las líneas"
      className="grid content-start gap-3 border-t pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6 2xl:border-t 2xl:border-l-0 2xl:pt-3 2xl:pl-0"
    >
      <p className="text-xs font-medium text-muted-foreground">Cobro</p>
      <div className="flex items-center gap-4">
        <div className="relative grid size-[76px] shrink-0 place-items-center">
          <ProgressRing
            pct={summary.pct}
            tone={isDone ? "success" : "primary"}
            label={`${summary.pct}% de los ítems cobrado`}
            size="lg"
            className="absolute inset-0"
          />
          <span className="text-lg font-semibold tabular-nums">
            <CountUp value={summary.pct} />%
          </span>
        </div>
        <dl className="grid gap-1 text-sm">
          <div className="flex gap-1.5">
            <dt className="text-muted-foreground">Cobrados</dt>
            <dd className="font-medium tabular-nums">
              {summary.collected} de {summary.items}
            </dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="text-muted-foreground">Pendientes</dt>
            <dd className="font-medium tabular-nums">{summary.pending}</dd>
          </div>
        </dl>
      </div>
      {canCollect && (
        <CollectPopover
          choices={scopeChoices(state, props.options)}
          resolveItems={(text) => resolveItems(state, text)}
          onApply={(scope, collected, invoiceNumber) => {
            const result = markCollected(state.lines, scope, {
              collected,
              invoiceNumber,
            });
            props.dispatch({ type: "setLines", lines: result.lines });
            props.onNotice({
              tone: "info",
              text:
                result.touched === 0
                  ? "No había líneas guardadas que cambiar en ese alcance."
                  : `${result.touched} ${result.touched === 1 ? "línea cambiada" : "líneas cambiadas"}. Guarda para confirmar el cobro.`,
            });
          }}
        />
      )}
    </section>
  );
}

function scopeChoices(state: LinesState, options: CvGridOptions): ScopeChoices {
  const items = state.lines.filter((line) => line.kind === "ITEM");
  const used = (catalog: Option[], ids: (string | null)[]) =>
    catalog.filter((option) => ids.includes(option.id));
  const groupKeys = items.map((line) => line.groupKey);
  return {
    GROUP: [
      ...(groupKeys.includes(null)
        ? [{ id: NO_GROUP, label: "Sin lote" }]
        : []),
      ...state.groups
        .filter((group) => groupKeys.includes(group.key))
        .map((group) => ({ id: group.key, label: group.name })),
    ],
    TECHNOLOGY: used(
      options.technologies,
      items.map((l) => l.technologyId),
    ),
    SUPPLIER: used(
      options.suppliers,
      items.map((l) => l.supplierId),
    ),
    AREA: used(
      options.areas,
      items.map((l) => l.areaId),
    ),
  };
}

// TRAMPA: state.lines ya está en el orden visible (por lote); los números se calculan como en la grilla.
function resolveItems(state: LinesState, text: string): ItemsResolution {
  const { labels } = numberItems(
    state.lines.map((line) => ({ ...line, sectionKey: line.groupKey })),
  );
  const byLabel = new Map(
    labels.flatMap((label, index) => {
      const key = state.lines[index]?.key;
      return label && key ? [[label, key] as const] : [];
    }),
  );
  const selection = parseItemSelection(text, [...byLabel.keys()]);
  if (!selection.ok) return selection;
  return {
    ok: true,
    keys: selection.labels.flatMap((label) => byLabel.get(label) ?? []),
  };
}
