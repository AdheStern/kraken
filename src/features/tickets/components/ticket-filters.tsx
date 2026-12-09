// src/features/tickets/components/ticket-filters.tsx
// Filtros de los tickets por número o título («/» lleva al buscador), cliente, área, «solo míos» y, en la vista
// de lista, estado y conformidad del cliente (listos para cerrar, §2.11); viven en la URL.
"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useShortcuts } from "@/components/shortcuts/use-shortcuts";
import { Input } from "@/components/ui/input";
import { OptionSelect, type SelectOption } from "@/components/ui/option-select";
import { STATUS_LABELS } from "../ticket-labels";

type Props = {
  customers: SelectOption[];
  areas: SelectOption[];
  canFilterMine: boolean;
  // POR QUÉ: el tablero ya separa por estado en columnas; la lista lo filtra.
  canFilterStatus?: boolean;
};

const MINE_OPTIONS: SelectOption[] = [{ id: "mios", label: "Solo los míos" }];
const STATUS_OPTIONS: SelectOption[] = Object.entries(STATUS_LABELS).map(
  ([id, label]) => ({ id, label }),
);
const CONFORMITY_OPTIONS: SelectOption[] = [
  { id: "listo", label: "Listos para cerrar" },
  { id: "pendiente", label: "Esperan conformidad" },
  { id: "no_conforme", label: "Cliente no conforme" },
];
const SEARCH_DELAY_MS = 300;

export function TicketFilters({
  customers,
  areas,
  canFilterMine,
  canFilterStatus = false,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [search, setSearch] = useState(params.get("q") ?? "");
  const searchRef = useRef<HTMLInputElement>(null);
  useShortcuts({ "list.filter": () => searchRef.current?.focus() });

  function update(key: string, value: string | null) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("pagina");
    router.replace(`${pathname}?${next.toString()}`);
  }

  useEffect(() => {
    if (search === (params.get("q") ?? "")) return;
    const timeout = setTimeout(
      () => update("q", search.trim() || null),
      SEARCH_DELAY_MS,
    );
    return () => clearTimeout(timeout);
  });

  return (
    <div
      data-tour="ticket-filtros"
      className="flex flex-col gap-2 sm:flex-row sm:flex-wrap"
    >
      <div className="relative sm:w-64">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          ref={searchRef}
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Número o título"
          aria-label="Buscar ticket"
          className="h-9 pl-8"
        />
      </div>
      <OptionSelect
        aria-label="Filtrar por cliente"
        className="h-9 sm:w-72"
        value={params.get("cliente")}
        options={customers}
        emptyLabel="Todos los clientes"
        onValueChange={(v) => update("cliente", v)}
      />
      <OptionSelect
        aria-label="Filtrar por área"
        className="h-9 sm:w-44"
        value={params.get("area")}
        options={areas}
        emptyLabel="Todas las áreas"
        onValueChange={(v) => update("area", v)}
      />
      {canFilterStatus && (
        <OptionSelect
          aria-label="Filtrar por estado"
          className="h-9 sm:w-44"
          value={params.get("estado")}
          options={STATUS_OPTIONS}
          emptyLabel="Todos los estados"
          onValueChange={(v) => update("estado", v)}
        />
      )}
      {canFilterStatus && (
        <OptionSelect
          aria-label="Filtrar por conformidad del cliente"
          className="h-9 sm:w-48"
          value={params.get("conformidad")}
          options={CONFORMITY_OPTIONS}
          emptyLabel="Toda conformidad"
          onValueChange={(v) => update("conformidad", v)}
        />
      )}
      {canFilterMine && (
        <OptionSelect
          aria-label="Filtrar por encargado"
          className="h-9 sm:w-44"
          value={params.get("vista")}
          options={MINE_OPTIONS}
          emptyLabel="Todos los tickets"
          onValueChange={(v) => update("vista", v)}
        />
      )}
    </div>
  );
}
