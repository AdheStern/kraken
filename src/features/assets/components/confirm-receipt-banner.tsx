// src/features/assets/components/confirm-receipt-banner.tsx
// Aviso a la persona que tiene un equipo sin confirmar: revisa las piezas y confirma que lo recibió
// (AGENTS.md §2.12 [CONFIRMAR]: un clic basta o hace falta el acta firmada).
"use client";

import { CircleCheck, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { confirmAssetReceipt } from "../actions/confirm-asset-receipt";
import { useAssetAction } from "./use-asset-action";

export function ConfirmReceiptBanner({
  assetId,
  tag,
}: {
  assetId: string;
  tag: string;
}) {
  const { run, isPending, error } = useAssetAction();
  return (
    <section
      aria-label="Confirmar recepción"
      className="flex flex-wrap items-center gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm"
    >
      <p className="min-w-0 flex-1">
        <span className="font-medium">{tag} está a tu nombre.</span> Revisa que
        las piezas de abajo coincidan con lo que recibiste y confírmalo.
      </p>
      <Button
        size="sm"
        onClick={() => run(() => confirmAssetReceipt({ assetId }))}
        disabled={isPending}
      >
        {isPending ? (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        ) : (
          <CircleCheck aria-hidden="true" />
        )}
        Lo recibí
      </Button>
      {error && (
        <p role="alert" className="w-full text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
