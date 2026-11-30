// src/features/customers/components/supplier-table.tsx
// Pestaña «Proveedores» de Clientes (decisión 2026-11-30): nombre (abre la ficha con sus contactos), NIT y cuántos
// contactos activos tiene; los dados de baja, atenuados.
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { KrakenEmpty } from "@/components/brand/kraken-empty";
import { cn } from "@/lib/utils";
import type { SupplierRow } from "../types";

type Props = { suppliers: SupplierRow[]; search: string };

export function SupplierTable({ suppliers, search }: Props) {
  if (suppliers.length === 0)
    return search ? (
      <KrakenEmpty
        compact
        mood="curious"
        title={`Ningún proveedor coincide con «${search}».`}
      >
        Busca por otra parte del nombre o por el NIT.
      </KrakenEmpty>
    ) : (
      <KrakenEmpty compact title="Todavía no hay proveedores.">
        Administración los da de alta en el catálogo de proveedores; después se
        les agregan contactos aquí.
      </KrakenEmpty>
    );
  return (
    <ul className="kr-surface divide-y divide-border/60 rounded-xl">
      {suppliers.map((s) => (
        <li
          key={s.id}
          className={cn(
            "relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 px-4 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_8rem_7rem_auto]",
            !s.isActive && "text-muted-foreground",
          )}
        >
          <Link
            href={`/clientes/proveedores/${s.id}`}
            className="truncate font-medium after:absolute after:inset-0 hover:underline"
          >
            {s.name}
          </Link>
          <span className="hidden tabular-nums text-muted-foreground sm:block">
            {s.taxId ? `NIT ${s.taxId}` : "Sin NIT"}
          </span>
          <span className="hidden text-muted-foreground sm:block">
            {s.isActive
              ? `${s.contactCount} ${s.contactCount === 1 ? "contacto" : "contactos"}`
              : "Dado de baja"}
          </span>
          <ChevronRight
            className="size-4 text-muted-foreground"
            aria-hidden="true"
          />
        </li>
      ))}
    </ul>
  );
}
