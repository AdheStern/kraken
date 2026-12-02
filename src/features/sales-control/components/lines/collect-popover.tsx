// src/features/sales-control/components/lines/collect-popover.tsx
// «Cobrar»: marca o desmarca como cobradas varias líneas de una vez (todo el CV, un lote, una tecnología, un proveedor
// o un área) y escribe el N° de factura en las que no lo tienen (AGENTS.md §2.1, decisión 2026-12-02).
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
export type ScopeChoices = Record<Exclude<ScopeKind, "ALL">, Option[]>;

const KINDS: { id: ScopeKind; label: string }[] = [
  { id: "ALL", label: "Todo el CV" },
  { id: "GROUP", label: "Un lote" },
  { id: "TECHNOLOGY", label: "Una tecnología" },
  { id: "SUPPLIER", label: "Un proveedor" },
  { id: "AREA", label: "Un área" },
];
// POR QUÉ: el selector no admite null como valor; las líneas sin lote viajan con esta clave.
export const NO_GROUP = "__sin-lote__";

type Props = {
  choices: ScopeChoices;
  onApply: (scope: CollectScope, collected: boolean, invoice: string) => void;
};

export function CollectPopover({ choices, onApply }: Props) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<ScopeKind>("ALL");
  const [value, setValue] = useState<string | null>(null);
  const [invoice, setInvoice] = useState("");
  const kinds = KINDS.filter((k) => k.id === "ALL" || choices[k.id].length > 0);
  const scope = toScope(kind, value);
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
        {kind !== "ALL" && (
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
  if (!value) return null;
  if (kind === "GROUP")
    return { kind, groupKey: value === NO_GROUP ? null : value };
  return { kind, id: value };
}
