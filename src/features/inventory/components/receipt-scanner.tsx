// src/features/inventory/components/receipt-scanner.tsx
// Escáner del ingreso, con lector o cámara (AGENTS.md §2.8, decisión 2026-12-28): cada lectura llena las filas, y
// mientras se leen los seriales de un producto lo dice y permite terminar.
"use client";

import { useState } from "react";
import { PosScanner } from "@/components/scan/pos-scanner";
import { Button } from "@/components/ui/button";
import type { ReceiptDraftRow } from "@/domain/inventory/parse-receipt-rows";
import type { ReceiptProduct } from "../types";
import { applyReceiptScan, findReceiptItem } from "./receipt-scan";

type Props = {
  rows: ReceiptDraftRow[];
  products: ReceiptProduct[];
  onRows: (rows: ReceiptDraftRow[]) => void;
  onNew: (code: string) => void;
};

export function ReceiptScanner({ rows, products, onRows, onNew }: Props) {
  const [readingCode, setReadingCode] = useState<string | null>(null);
  const reading = readingCode
    ? findReceiptItem(products, rows, readingCode)
    : null;

  function scan(text: string) {
    const result = applyReceiptScan(rows, products, readingCode, text);
    if (result.kind === "rejected")
      return { ok: false, message: result.message };
    if (result.kind === "new") {
      // POR QUÉ: si al crearlo se le ponen seriales, las lecturas siguientes son los seriales que faltan.
      setReadingCode(result.code);
      onNew(result.code);
      return {
        ok: true,
        close: true,
        message: `${result.code} es nuevo: complétalo una vez y sigue escaneando.`,
      };
    }
    if (result.kind === "reading") setReadingCode(result.code);
    else onRows(result.rows);
    return { ok: true, message: result.message };
  }

  return (
    <div className="grid gap-2">
      <PosScanner onScan={scan} />
      {reading?.isSerialized && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-primary/10 px-4 py-2 text-sm">
          <p>
            Leyendo seriales de{" "}
            <span className="font-mono font-medium">{reading.code}</span>. Para
            un producto nuevo, termina primero.
          </p>
          <Button
            type="button"
            variant="outline"
            className="h-10"
            onClick={() => setReadingCode(null)}
          >
            Terminar
          </Button>
        </div>
      )}
    </div>
  );
}
