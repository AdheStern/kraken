// src/features/inventory/components/new-transfer-form.tsx
// Alta de un traspaso: origen y destino, lo que viaja tocado o escaneado como en el POS (con sus seriales) y
// notas; se guarda como borrador o se envía de una vez (AGENTS.md §2.8). Mismo marco de mosaicos que el POS.
"use client";

import { LoaderCircle, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMarkCreated } from "@/components/forms/fresh-after-create";
import { RequiredMark } from "@/components/forms/required-mark";
import { PosWorkspace } from "@/components/scan/pos-workspace";
import { useShortcuts } from "@/components/shortcuts/use-shortcuts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/option-select";
import { createTransfer } from "../actions/create-transfer";
import { sendTransfer } from "../actions/send-transfer";
import type { PosCatalogItem, WarehouseTab } from "../types";
import { CartTiles } from "./cart-tiles";
import { type CartLine, lineQuantity } from "./pos-cart";
import { PosProductPicker } from "./pos-product-picker";

type Props = {
  warehouses: WarehouseTab[];
  origin: WarehouseTab;
  catalog: PosCatalogItem[];
};

export function NewTransferForm({ warehouses, origin, catalog }: Props) {
  const router = useRouter();
  const markCreated = useMarkCreated();
  const [destinationId, setDestinationId] = useState<string | null>(
    warehouses.find((w) => w.id !== origin.id)?.id ?? null,
  );
  const [cart, setCart] = useState<CartLine[]>([]);
  const [notes, setNotes] = useState("");
  const [pending, setPending] = useState<"draft" | "send" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const options = (exclude: string | null) =>
    warehouses
      .filter((w) => w.id !== exclude)
      .map((w) => ({ id: w.id, label: w.name }));

  async function save(send: boolean) {
    if (!destinationId) return setError("Elige el almacén de destino.");
    setPending(send ? "send" : "draft");
    setError(null);
    const created = await createTransfer({
      originWarehouseId: origin.id,
      destinationWarehouseId: destinationId,
      notes,
      lines: cart.map((l) => ({
        productId: l.item.productId,
        quantity: String(lineQuantity(l)),
        serials: l.serials,
      })),
    });
    const sent =
      created.ok && send
        ? await sendTransfer({ transferId: created.data.transferId })
        : null;
    setPending(null);
    if (!created.ok) return setError(created.error.message);
    if (sent && !sent.ok) setError(`Quedó en borrador: ${sent.error.message}`);
    markCreated();
    router.push(`/inventario/traspasos/${created.data.transferId}`);
  }

  const units = cart.reduce((sum, l) => sum + lineQuantity(l), 0);
  useShortcuts({
    "inv.confirm": () => cart.length > 0 && !pending && void save(true),
  });

  return (
    <PosWorkspace
      title="Traspaso"
      summary={units === 1 ? "1 artículo" : `${units} artículos`}
      products={
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <div className="grid gap-1.5">
              <Label className="text-xs text-muted-foreground">
                <span>
                  Desde
                  <RequiredMark />
                </span>
              </Label>
              <OptionSelect
                aria-label="Almacén de origen"
                value={origin.id}
                options={options(null)}
                onValueChange={(id) => {
                  const code = warehouses.find((w) => w.id === id)?.code;
                  if (code)
                    router.push(
                      `/inventario/traspasos/nuevo?origen=${encodeURIComponent(code)}`,
                    );
                }}
                className="h-12 w-full"
              />
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs text-muted-foreground">
                <span>
                  Hacia
                  <RequiredMark />
                </span>
              </Label>
              <OptionSelect
                aria-label="Almacén de destino"
                value={destinationId}
                options={options(origin.id)}
                onValueChange={setDestinationId}
                className="h-12 w-full"
              />
            </div>
          </div>
          <PosProductPicker catalog={catalog} cart={cart} onChange={setCart} />
        </>
      }
      panel={
        <>
          <CartTiles cart={cart} onChange={setCart} />
          <Input
            value={notes}
            placeholder="Notas (opcional)"
            aria-label="Notas"
            className="h-12"
            onChange={(e) => setNotes(e.target.value)}
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              className="h-12"
              disabled={cart.length === 0 || pending !== null}
              onClick={() => save(false)}
            >
              {pending === "draft" && (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              )}
              Guardar borrador
            </Button>
            <Button
              className="h-12"
              disabled={cart.length === 0 || pending !== null}
              onClick={() => save(true)}
            >
              {pending === "send" ? (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              ) : (
                <Send aria-hidden="true" />
              )}
              Crear y enviar
            </Button>
          </div>
        </>
      }
    />
  );
}
