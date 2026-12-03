// src/features/assets/components/accessory-move-dialog.tsx
// Ingresa al almacén, entrega a una persona o registra la devolución de un accesorio por cantidad
// (AGENTS.md §2.12). Solo TI.
"use client";

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { CatalogCombobox } from "@/components/forms/catalog-combobox";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { registerAccessoryMove } from "../actions/register-accessory-move";
import type { AccessoryOptions } from "../types";
import { RequiredField } from "./required-field";
import { useAssetAction } from "./use-asset-action";

type Kind = "ALTA" | "ASIGNACION" | "DEVOLUCION";

const TEXTS: Record<Kind, { trigger: string; title: string; place: string }> = {
  ALTA: { trigger: "Ingresar", title: "Ingreso al almacén", place: "Almacén" },
  ASIGNACION: {
    trigger: "Entregar",
    title: "Entrega a una persona",
    place: "Sale del almacén",
  },
  DEVOLUCION: {
    trigger: "Registrar devolución",
    title: "Devolución al almacén",
    place: "Vuelve al almacén",
  },
};

type Props = { kind: Kind; options: AccessoryOptions };

export function AccessoryMoveDialog({ kind, options }: Props) {
  const text = TEXTS[kind];
  const [open, setOpen] = useState(false);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [warehouseId, setWarehouseId] = useState<string | null>(
    options.defaultWarehouseId ?? options.warehouses[0]?.id ?? null,
  );
  const [personId, setPersonId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState("1");
  const { run, isPending, error } = useAssetAction();
  const needsPerson = kind !== "ALTA";
  const ready =
    categoryId &&
    warehouseId &&
    Number(quantity) > 0 &&
    (!needsPerson || personId);

  async function confirm() {
    if (!categoryId || !warehouseId) return;
    const input = {
      kind,
      categoryId,
      warehouseId,
      personId: needsPerson ? personId : null,
      quantity: Number(quantity),
      reason: "",
    };
    if (await run(() => registerAccessoryMove(input))) setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button size="sm" variant={kind === "ALTA" ? "default" : "outline"} />
        }
      >
        {text.trigger}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{text.title}</DialogTitle>
        </DialogHeader>
        <RequiredField id="acc-cat" label="Accesorio">
          <OptionSelect
            id="acc-cat"
            value={categoryId}
            options={options.categories}
            onValueChange={setCategoryId}
          />
        </RequiredField>
        {needsPerson && (
          <RequiredField id="acc-person" label="Persona">
            <CatalogCombobox
              id="acc-person"
              options={options.people}
              value={personId}
              onChange={setPersonId}
              placeholder="Busca por nombre"
            />
          </RequiredField>
        )}
        <RequiredField id="acc-wh" label={text.place}>
          <OptionSelect
            id="acc-wh"
            value={warehouseId}
            options={options.warehouses}
            onValueChange={setWarehouseId}
          />
        </RequiredField>
        <RequiredField id="acc-qty" label="Cantidad">
          <Input
            id="acc-qty"
            inputMode="numeric"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </RequiredField>
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <DialogFooter>
          <Button onClick={confirm} disabled={isPending || !ready}>
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            {text.trigger}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
