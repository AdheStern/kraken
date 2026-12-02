// src/features/sales-control/components/lines/collect-popover.tsx
// «Cobrar»: marca o desmarca como cobradas varias líneas de una vez (todo el CV, ítems por número como «1-3, 5, 7.1»,
// un lote, una tecnología, un proveedor o un área) y escribe el N° de factura en las que no lo tienen (AGENTS.md
// §2.1, decisión 2026-12-02).
"use client";

import { HandCoins } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { CollectScope } from "../../mark-collected";
import type { Option } from "../../types";

type ScopeKind = CollectScope["kind"];
// Cada alcance con sus valores: solo los que tienen algún ítem en el CV.
export type ScopeChoices = Record<
  Exclude<ScopeKind, "ALL" | "ITEMS">,
  Option[]
>;
export type ItemsResolution =
  | { ok: true; keys: string[] }
  | { ok: false; message: string };

const KINDS: { id: ScopeKind; label: string }[] = [
  { id: "ALL", label: "Todo el CV" },
  { id: "ITEMS", label: "Ítems por número" },
  { id: "GROUP", label: "Un lote" },
  { id: "TECHNOLOGY", label: "Una tecnología" },
  { id: "SUPPLIER", label: "Un proveedor" },
  { id: "AREA", label: "Un área" },
];
// POR QUÉ: el selector no admite null como valor; las líneas sin lote viajan con esta clave.
export const NO_GROUP = "__sin-lote__";

type Props = {
  choices: ScopeChoices;
  resolveItems: (text: string) => ItemsResolution;
  onApply: (scope: CollectScope, collected: boolean, invoice: string) => void;
};

export function CollectPopover({ choices, resolveItems, onApply }: Props) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<ScopeKind>("ALL");
  const [value, setValue] = useState<string | null>(null);
  const [items, setItems] = useState("");
  const [invoice, setInvoice] = useState("");
  const kinds = KINDS.filter(
    (k) => k.id === "ALL" || k.id === "ITEMS" || choices[k.id].length > 0,
  );
  const resolved = kind === "ITEMS" ? resolveItems(items) : null;
  const scope = resolved
    ? resolved.ok
      ? ({ kind: "ITEMS", keys: resolved.keys } as const)
      : null
    : toScope(kind, value);
  const apply = (collected: boolean) => {
    if (!scope) return;
    onApply(scope, collected, invoice);
    setOpen(false);
    setInvoice("");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button size="sm" variant="outline" />}>
        <HandCoins aria-hidden="true" />
        Cobrar
      </PopoverTrigger>
      <PopoverContent align="end" className="grid w-64 gap-2">
        <p className="text-xs font-medium text-muted-foreground">
          Marcar como cobrado
        </p>
        <OptionSelect
          aria-label="Alcance"
          size="sm"
          value={kind}
          options={kinds}
          onValueChange={(next) => {
            setKind((next as ScopeKind | null) ?? "ALL");
            setValue(null);
          }}
        />
        {kind === "ITEMS" && (
          <>
            <Input
              aria-label="Ítems"
              placeholder="1-3, 5, 7.1"
              value={items}
              onChange={(event) => setItems(event.target.value)}
              className="h-8 text-xs md:text-xs"
            />
            {items.trim() !== "" && resolved && !resolved.ok && (
              <p className="text-xs text-destructive">{resolved.message}</p>
            )}
          </>
        )}
        {kind !== "ALL" && kind !== "ITEMS" && (
          <OptionSelect
            aria-label="Cuál"
            size="sm"
            value={value}
            options={choices[kind]}
            placeholder="Elige cuál"
            onValueChange={setValue}
          />
        )}
        <Input
          aria-label="N° de factura"
          placeholder="N° de factura (opcional)"
          value={invoice}
          maxLength={60}
          onChange={(event) => setInvoice(event.target.value)}
          className="h-8 text-xs md:text-xs"
        />
        <p className="text-xs text-muted-foreground">
          La factura se escribe solo en las líneas que no la tienen.
        </p>
        <div className="flex gap-1.5">
          <Button size="xs" disabled={!scope} onClick={() => apply(true)}>
            Marcar cobrado
          </Button>
          <Button
            size="xs"
            variant="outline"
            disabled={!scope}
            onClick={() => apply(false)}
          >
            Desmarcar
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function toScope(kind: ScopeKind, value: string | null): CollectScope | null {
  if (kind === "ALL") return { kind };
  if (kind === "ITEMS") return null;
  if (!value) return null;
  if (kind === "GROUP")
    return { kind, groupKey: value === NO_GROUP ? null : value };
  return { kind, id: value };
}
