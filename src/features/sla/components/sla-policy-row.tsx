// src/features/sla/components/sla-policy-row.tsx
// Fila editable de una política de SLA: horas de primera respuesta y de resolución, activa o no. La de un cliente
// muestra la general que rige mientras la propia no esté activa (decisión 2026-12-12).
"use client";

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { RequiredMark } from "@/components/forms/required-mark";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdminAction } from "@/features/admin/components/use-admin-action";
import { upsertSlaPolicy } from "../actions/upsert-sla-policy";
import type { SlaPolicyRow as Row } from "../types";

const PRIORITY_LABELS = {
  CRITICA: "Crítica",
  ALTA: "Alta",
  MEDIA: "Media",
  BAJA: "Baja",
} as const;
const toHours = (minutes: number | null) =>
  minutes === null ? "" : String(Number((minutes / 60).toFixed(2)));

type Props = {
  row: Row;
  // Solo en la ficha de un cliente: su política propia y la general que la respalda.
  customer?: { id: string; general: Row };
};

export function SlaPolicyRow({ row, customer }: Props) {
  const [first, setFirst] = useState(toHours(row.firstResponseMinutes));
  const [resolution, setResolution] = useState(toHours(row.resolutionMinutes));
  const [isActive, setIsActive] = useState(row.isActive);
  const { run, isPending, error } = useAdminAction();
  const id = `${row.modality}-${row.priority}`;
  const isDirty =
    first !== toHours(row.firstResponseMinutes) ||
    resolution !== toHours(row.resolutionMinutes) ||
    isActive !== row.isActive;

  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="grid items-end gap-3 sm:grid-cols-[6rem_minmax(0,12rem)_minmax(0,12rem)_auto_auto] sm:justify-start">
        <span className="text-sm font-medium">
          {PRIORITY_LABELS[row.priority]}
        </span>
        <Label className="grid gap-1 text-[13px] font-normal text-muted-foreground">
          <span>
            Primera respuesta (h)
            <RequiredMark />
          </span>
          <Input
            id={`${id}-first`}
            inputMode="decimal"
            className="tabular-nums"
            placeholder={toHours(
              customer?.general.firstResponseMinutes ?? null,
            )}
            value={first}
            onChange={(e) => setFirst(e.target.value)}
          />
        </Label>
        <Label className="grid gap-1 text-[13px] font-normal text-muted-foreground">
          <span>
            Resolución (h)
            <RequiredMark />
          </span>
          <Input
            id={`${id}-resolution`}
            inputMode="decimal"
            className="tabular-nums"
            placeholder={toHours(customer?.general.resolutionMinutes ?? null)}
            value={resolution}
            onChange={(e) => setResolution(e.target.value)}
          />
        </Label>
        <Label className="flex h-9 items-center gap-2 text-sm font-normal">
          <Checkbox
            checked={isActive}
            onCheckedChange={(v) => setIsActive(v === true)}
          />
          {customer ? "Propia" : "Activa"}
        </Label>
        <Button
          size="sm"
          disabled={!isDirty || isPending}
          onClick={() =>
            run(() =>
              upsertSlaPolicy({
                customerId: customer?.id ?? null,
                modality: row.modality,
                priority: row.priority,
                firstResponseHours: first,
                resolutionHours: resolution,
                isActive,
              }),
            )
          }
        >
          {isPending && (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          )}
          Guardar
        </Button>
      </div>
      {customer && !isActive && (
        <p className="text-xs text-muted-foreground">
          {fallbackText(customer.general)}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
    </li>
  );
}

function fallbackText(general: Row): string {
  return general.isActive
    ? `Rige la general: ${toHours(general.firstResponseMinutes)} h de primera respuesta y ${toHours(general.resolutionMinutes)} h de resolución.`
    : "Sin política general activa: no se mide el SLA de esta prioridad.";
}
