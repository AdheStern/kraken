// src/features/admin/components/customer-internal-button.tsx
// Marca o desmarca desde su ficha al cliente que representa a DIMA en los tickets internos (decisión 2026-12-12).
"use client";

import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setCustomerInternal } from "../actions/set-customer-internal";
import { useAdminAction } from "./use-admin-action";

type Props = { id: string; isInternal: boolean };

export function CustomerInternalButton({ id, isInternal }: Props) {
  const { isPending, error, run } = useAdminAction();
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="outline"
        size="sm"
        disabled={isPending}
        onClick={() =>
          run(() => setCustomerInternal({ id, isInternal: !isInternal }))
        }
      >
        {isPending && (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        )}
        {isInternal
          ? "Ya no es cliente interno"
          : "Marcar como cliente interno"}
      </Button>
      {error && (
        <p
          role="alert"
          className="max-w-xs text-right text-sm text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}
