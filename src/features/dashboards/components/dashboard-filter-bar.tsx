// src/features/dashboards/components/dashboard-filter-bar.tsx
// Una sola fila de filtros sobre todo el tablero: periodo primero, luego área, ciudad y, en operación, cliente y
// origen (clientes, internos o todos; solo si existe el cliente interno, decisión 2026-12-12).
// Viven en la URL, así un corte se comparte con un enlace (AGENTS.md §6).
"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { OptionSelect } from "@/components/ui/option-select";
import type { PeriodKind } from "@/domain/dashboards/period";
import type { FilterOption } from "../queries/get-filter-options";
import type { PeriodOption } from "../schemas/dashboard-filters";

const ALL = "TODAS";

const ORIGINS: FilterOption[] = [
  { id: "CLIENTES", label: "Tickets de clientes" },
  { id: "INTERNOS", label: "Tickets internos" },
  { id: "TODOS", label: "Clientes e internos" },
];

const KINDS: FilterOption[] = [
  { id: "MES", label: "Mes" },
  { id: "TRIMESTRE", label: "Quarter" },
  { id: "ANIO", label: "Año" },
];

type Props = {
  periods: Record<PeriodKind, PeriodOption[]>;
  kind: PeriodKind;
  period: string;
  areas: FilterOption[];
  cities: FilterOption[];
  customers?: FilterOption[];
  showOrigin?: boolean;
  showCity?: boolean;
  showPeriod?: boolean;
};

export function DashboardFilterBar({
  periods,
  kind,
  period,
  areas,
  cities,
  customers = [],
  showOrigin = false,
  showCity = true,
  showPeriod = true,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();

  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value && value !== ALL) next.set(key, value);
    else next.delete(key);
    startTransition(() =>
      router.replace(`${pathname}?${next.toString()}`, { scroll: false }),
    );
  }

  return (
    <div
      data-tour="tablero-filtros"
      className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
      data-pending={isPending || undefined}
    >
      {showPeriod && (
        <>
          <FilterSelect
            label="Tipo de periodo"
            value={kind}
            options={KINDS}
            onChange={(v) =>
              update("periodo", periods[v as PeriodKind]?.[0]?.token ?? "")
            }
            className="sm:w-36"
          />
          <FilterSelect
            label="Periodo"
            value={period}
            options={periods[kind].map((p) => ({
              id: p.token,
              label: p.label,
            }))}
            onChange={(v) => update("periodo", v)}
            className="sm:w-52"
          />
        </>
      )}
      {areas.length > 0 && (
        <FilterSelect
          label="Área"
          value={params.get("area") ?? ALL}
          options={[{ id: ALL, label: "Todas las áreas" }, ...areas]}
          onChange={(v) => update("area", v)}
          className="col-span-2 sm:w-52"
        />
      )}
      {showCity && cities.length > 1 && (
        <FilterSelect
          label="Ciudad"
          value={params.get("ciudad") ?? ALL}
          options={[{ id: ALL, label: "Todas las ciudades" }, ...cities]}
          onChange={(v) => update("ciudad", v)}
          className="col-span-2 sm:w-52"
        />
      )}
      {customers.length > 0 && (
        <FilterSelect
          label="Cliente"
          value={params.get("cliente") ?? ALL}
          options={[{ id: ALL, label: "Todos los clientes" }, ...customers]}
          onChange={(v) => update("cliente", v)}
          className="col-span-2 sm:w-64"
        />
      )}
      {showOrigin && !params.get("cliente") && (
        <FilterSelect
          label="Origen"
          value={params.get("origen") ?? "CLIENTES"}
          options={ORIGINS}
          onChange={(v) => update("origen", v === "CLIENTES" ? "" : v)}
          className="col-span-2 sm:w-52"
        />
      )}
    </div>
  );
}

type SelectProps = {
  label: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
  className: string;
};

function FilterSelect({
  label,
  value,
  options,
  onChange,
  className,
}: SelectProps) {
  return (
    <OptionSelect
      value={value}
      options={options}
      onValueChange={(v) => v && onChange(v)}
      placeholder={label}
      className={className}
      aria-label={`Filtrar por ${label.toLowerCase()}`}
    />
  );
}
