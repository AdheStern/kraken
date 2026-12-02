// src/features/sales-control/components/lines/post-sale-toolbar.tsx
// Barra de las líneas fuera del borrador: guarda los datos posventa de la versión aprobada (observaciones, PO#, BC,
// activación y seriales), y GROSS UP, RET DIMA, el rango de activación, el color y los seriales, que se corrigen en
// cualquier estado (AGENTS.md §2.3).
"use client";

import { LoaderCircle, Save } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { LineEditRights } from "./item-cell-context";

type Props = {
  rights: LineEditRights;
  isDirty: boolean;
  isSaving: boolean;
  onSave: () => void;
  columnsMenu: ReactNode;
};

export function PostSaleToolbar({
  rights,
  isDirty,
  isSaving,
  onSave,
  columnsMenu,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="text-base font-semibold">Líneas</h2>
      <p className="mr-auto text-sm text-muted-foreground">{message(rights)}</p>
      {columnsMenu}
      <Button size="sm" onClick={onSave} disabled={!isDirty || isSaving}>
        {isSaving ? (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        ) : (
          <Save aria-hidden="true" />
        )}
        Guardar
      </Button>
    </div>
  );
}

function message(rights: LineEditRights) {
  const fields = [
    ...(rights.canEditPostSale ? ["observaciones", "PO#", "BC"] : []),
    ...(rights.canEditWithholdings ? ["GROSS UP", "RET DIMA"] : []),
    ...(rights.canEditPostSale || rights.canEditActivation
      ? ["el rango de activación"]
      : []),
    ...(rights.canEditLineMarks
      ? ["el color de las filas", "los seriales"]
      : []),
    ...(rights.canEditBilling ? ["la factura y el cobro"] : []),
  ];
  const list =
    fields.length > 1
      ? `${fields.slice(0, -1).join(", ")} y ${fields.at(-1)}`
      : (fields[0] ?? "");
  return rights.canEditPostSale
    ? `Versión aprobada: puedes completar ${list}. Los montos no cambian.`
    : `Puedes corregir ${list}. Los demás datos no cambian.`;
}
