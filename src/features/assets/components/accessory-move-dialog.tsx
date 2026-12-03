// src/features/assets/components/accessory-move-dialog.tsx
// Ingresa al almacén, entrega a una persona o registra la devolución de un accesorio por cantidad
// (AGENTS.md §2.12). Solo TI.
"use client";

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { CatalogCombobox } from "@/components/forms/catalog-combobox";
import { RequiredMark } from "@/components/forms/required-mark";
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
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/option-select";
import { registerAccessoryMove } from "../actions/register-accessory-move";
import type { AccessoryOptions } from "../types";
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
    options.warehouses[0]?.id ?? null,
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

  const field = (id: string, label: string, control: React.ReactNode) => (
    <div className="grid gap-1.5">
      <Label
        htmlFor={id}
        className="text-[13px] font-normal text-muted-foreground"
      >
        <span>
          {label}
          <RequiredMark />
        </span>
      </Label>
      {control}
    </div>
  );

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
        {field(
          "acc-cat",
          "Accesorio",
          <OptionSelect
            id="acc-cat"
            value={categoryId}
            options={options.categories}
            onValueChange={setCategoryId}
          />,
        )}
        {needsPerson &&
          field(
            "acc-person",
            "Persona",
            <CatalogCombobox
              id="acc-person"
              options={options.people}
              value={personId}
              onChange={setPersonId}
              placeholder="Busca por nombre"
            />,
          )}
        {field(
          "acc-wh",
          text.place,
          <OptionSelect
            id="acc-wh"
            value={warehouseId}
            options={options.warehouses}
            onValueChange={setWarehouseId}
          />,
        )}
        {field(
          "acc-qty",
          "Cantidad",
          <Input
            id="acc-qty"
            inputMode="numeric"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />,
        )}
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
