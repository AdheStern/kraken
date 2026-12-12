// src/features/dashboards/components/hours-usage-panel.tsx
// «Uso de las horas vendidas» del tablero operativo: bolsas de horas (decisión 2026-11-05) o contratos por vigencia
// (decisión 2026-12-12), por cliente, tecnología o área. Sin montos.
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { HoursUsageView, TermUsageView } from "../types";
import { HoursUsageTable } from "./hours-usage-table";
import { TermUsageTable } from "./term-usage-table";

const KINDS = [
  { key: "HORAS", label: "Bolsas de horas" },
  { key: "VIGENCIA", label: "Contratos por vigencia" },
] as const;

const VIEWS = [
  { key: "byCustomer", label: "Cliente" },
  { key: "byTechnology", label: "Tecnología" },
  { key: "byArea", label: "Área" },
] as const;

const MAX_ROWS = 10;

type Props = {
  usage: HoursUsageView;
  terms: TermUsageView;
  periodLabel: string;
};

export function HoursUsagePanel({ usage, terms, periodLabel }: Props) {
  const [kind, setKind] = useState<(typeof KINDS)[number]["key"]>("HORAS");
  const [view, setView] = useState<(typeof VIEWS)[number]["key"]>("byCustomer");
  return (
    <section className="kr-solid flex flex-col gap-3 rounded-xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium">Uso de las horas vendidas</h2>
        <div className="flex flex-wrap gap-3">
          <Toggle
            legend="Tipo de venta"
            options={KINDS}
            value={kind}
            onChange={setKind}
          />
          <Toggle
            legend="Agrupar por"
            options={VIEWS}
            value={view}
            onChange={setView}
          />
        </div>
      </div>
      {kind === "HORAS" ? (
        <HoursUsageTable
          rows={usage[view].slice(0, MAX_ROWS)}
          withPending={view === "byCustomer"}
        />
      ) : (
        <TermUsageTable
          rows={terms[view].slice(0, MAX_ROWS)}
          periodLabel={periodLabel}
        />
      )}
    </section>
  );
}

function Toggle<K extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
}) {
  return (
    <fieldset className="flex gap-1">
      <legend className="sr-only">{legend}</legend>
      {options.map((o) => (
        <Button
          key={o.key}
          size="sm"
          variant={value === o.key ? "default" : "ghost"}
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
        >
          {o.label}
        </Button>
      ))}
    </fieldset>
  );
}
