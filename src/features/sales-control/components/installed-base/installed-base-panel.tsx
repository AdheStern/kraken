// src/features/sales-control/components/installed-base/installed-base-panel.tsx
// Pestaña «Equipos y licencias» de la ficha del cliente: su base instalada con filtros por vigencia y
// tecnología (decisión 2026-12-09). Filtra en el navegador: son las líneas de un solo cliente.
"use client";

import { useState } from "react";
import { KrakenEmpty } from "@/components/brand/kraken-empty";
import { Button } from "@/components/ui/button";
import { OptionSelect } from "@/components/ui/option-select";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  type InstalledBaseFilter,
  matchesCoverageFilter,
} from "@/domain/sales-control/installed-base";
import type { InstalledBaseItem } from "../../queries/list-customer-installed-base";
import { InstalledBaseRow } from "./installed-base-row";

const FILTERS: { value: InstalledBaseFilter; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "vigentes", label: "Vigentes" },
  { value: "30", label: "Vencen en 30 d" },
  { value: "60", label: "60 d" },
  { value: "90", label: "90 d" },
  { value: "vencidos", label: "Vencidos" },
];

type Props = { items: InstalledBaseItem[]; canTraceSerials: boolean };

export function InstalledBasePanel({ items, canTraceSerials }: Props) {
  const [filter, setFilter] = useState<InstalledBaseFilter>("todos");
  const [technologyId, setTechnologyId] = useState<string | null>(null);
  if (items.length === 0)
    return (
      <KrakenEmpty title="Este cliente no tiene equipos ni licencias en CV que puedas ver.">
        Aparecen aquí las líneas de sus CV aprobados que tienen seriales o
        vigencia. Cárgalos en el CV para seguir sus renovaciones.
      </KrakenEmpty>
    );
  const technologies = [
    ...new Map(
      items.flatMap((i) =>
        i.technology ? [[i.technology.id, i.technology.name] as const] : [],
      ),
    ),
  ].map(([id, label]) => ({ id, label }));
  const visible = items.filter(
    (i) =>
      matchesCoverageFilter(i, filter) &&
      (!technologyId || i.technology?.id === technologyId),
  );
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <fieldset className="flex flex-wrap gap-1" aria-label="Vigencia">
          {FILTERS.map((f) => (
            <Button
              key={f.value}
              size="sm"
              variant={filter === f.value ? "default" : "outline"}
              aria-pressed={filter === f.value}
              onClick={() => setFilter(f.value)}
            >
              {f.label}
            </Button>
          ))}
        </fieldset>
        <OptionSelect
          aria-label="Tecnología"
          size="sm"
          className="w-56"
          value={technologyId}
          options={technologies}
          emptyLabel="Todas las tecnologías"
          onValueChange={(value) => setTechnologyId(value || null)}
        />
      </div>
      {visible.length === 0 ? (
        <KrakenEmpty
          compact
          mood="curious"
          title="Nada coincide con el filtro."
        >
          Elige «Todos» o cambia la tecnología.
        </KrakenEmpty>
      ) : (
        <div className="kr-surface overflow-x-auto rounded-xl">
          <Table className="min-w-[44rem]">
            <TableHeader>
              <TableRow>
                <TableHead>Producto</TableHead>
                <TableHead>Seriales</TableHead>
                <TableHead>Tecnología</TableHead>
                <TableHead>CV</TableHead>
                <TableHead>Vigencia</TableHead>
                <TableHead>Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((item) => (
                <InstalledBaseRow
                  key={item.lineId}
                  item={item}
                  canTraceSerials={canTraceSerials}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}
