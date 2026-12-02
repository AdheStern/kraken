// src/features/sales-control/components/lines/final-price-form.tsx
// Primer paso del precio final: USD y/o Bs, abiertos con el total vigente; los Bs siguen al USD × TC de venta hasta
// que se editen, y el motivo es obligatorio (§2.3, decisión 2026-11-19).
"use client";

import Decimal from "decimal.js";
import { MoneyInput } from "@/components/forms/money-input";
import { RequiredMark } from "@/components/forms/required-mark";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { roundHalfUp2 } from "@/domain/pricing/money";
import { formatAmount } from "@/lib/format-amount";

export type FinalPriceDraft = { usd: string; bs: string; reason: string };

type Props = {
  draft: FinalPriceDraft;
  bsFollowsUsd: boolean;
  saleFxRate: string;
  canClear: boolean;
  error: string | null;
  onChange: (draft: FinalPriceDraft) => void;
  onReview: (clear: boolean) => void;
};

const AMOUNT = /^\d{1,16}(\.\d{1,2})?$/;

export function FinalPriceForm({
  draft,
  bsFollowsUsd,
  saleFxRate,
  canClear,
  error,
  onChange,
  onReview,
}: Props) {
  const derivedBs =
    AMOUNT.test(draft.usd.trim()) && saleFxRate
      ? roundHalfUp2(new Decimal(draft.usd.trim()).times(saleFxRate))
      : null;
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-3">
        <Label className="grid gap-1.5 text-[13px] font-normal text-muted-foreground">
          Precio final USD
          <MoneyInput
            value={draft.usd}
            placeholder="12,500.00"
            onValueChange={(usd) => onChange({ ...draft, usd })}
          />
        </Label>
        <Label className="grid gap-1.5 text-[13px] font-normal text-muted-foreground">
          Precio final Bs
          <MoneyInput
            value={draft.bs}
            placeholder={
              derivedBs
                ? formatAmount(derivedBs.toFixed(2))
                : "Del TC de venta si lo dejas"
            }
            onValueChange={(bs) => onChange({ ...draft, bs })}
          />
        </Label>
      </div>
      {bsFollowsUsd && draft.bs.trim() && (
        <p className="text-xs text-muted-foreground">
          Los Bs siguen al USD con el TC de venta ({saleFxRate}) hasta que los
          cambies.
        </p>
      )}
      {derivedBs && !draft.bs.trim() && (
        <p className="text-xs text-muted-foreground tabular-nums">
          {`Sin Bs se usa USD × TC de venta (${saleFxRate}) = Bs ${formatAmount(derivedBs.toFixed(2))}.`}
        </p>
      )}
      <Label className="grid gap-1.5 text-[13px] font-normal text-muted-foreground">
        <span>
          Motivo
          <RequiredMark />
        </span>
        <Textarea
          rows={2}
          value={draft.reason}
          placeholder="Redondeo acordado con el cliente"
          onChange={(e) => onChange({ ...draft, reason: e.target.value })}
        />
      </Label>
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {canClear && (
          <Button variant="ghost" onClick={() => onReview(true)}>
            Quitar precio final
          </Button>
        )}
        <Button onClick={() => onReview(false)}>Revisar</Button>
      </div>
    </div>
  );
}
