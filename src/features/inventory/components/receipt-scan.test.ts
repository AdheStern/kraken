// src/features/inventory/components/receipt-scan.test.ts
// Lecturas del ingreso (AGENTS.md §2.8): suma unidades, reparte seriales y detecta productos nuevos.
import { describe, expect, it } from "vitest";
import type { ReceiptDraftRow } from "@/domain/inventory/parse-receipt-rows";
import type { ReceiptProduct } from "../types";
import { EMPTY_ROW } from "./receipt-draft";
import { applyReceiptScan } from "./receipt-scan";

const product = (code: string, isSerialized: boolean): ReceiptProduct => ({
  code,
  description: `Producto ${code}`,
  technology: null,
  isSerialized,
});
const PRODUCTS = [product("CAB-1", false), product("FG-40F", true)];

// Pasa varias lecturas seguidas, como la caja.
function scanAll(texts: string[], start: ReceiptDraftRow[] = [EMPTY_ROW]) {
  let rows = start;
  let reading: string | null = null;
  let last = applyReceiptScan(rows, PRODUCTS, reading, texts[0] ?? "");
  for (const [i, text] of texts.entries()) {
    if (i > 0) last = applyReceiptScan(rows, PRODUCTS, reading, text);
    if (last.kind === "rows") rows = last.rows;
    if (last.kind === "reading") reading = last.code;
  }
  return { rows, last };
}

describe("applyReceiptScan", () => {
  it("suma 1 por lectura del mismo código y conserva el costo", () => {
    const start = [
      { ...EMPTY_ROW, code: "CAB-1", quantity: "1,5", unitCostUsd: "2" },
    ];
    const { rows } = scanAll(["cab-1", "CAB-1"], start);
    expect(rows).toMatchObject([
      { code: "CAB-1", quantity: "3.5", unitCostUsd: "2" },
    ]);
  });

  it("tras el código de un serializado, cada lectura es un serial", () => {
    const { rows } = scanAll(["FG-40F", "S1", "S2", "CAB-1", "S3"]);
    expect(rows).toMatchObject([
      { code: "FG-40F", quantity: "3", serials: "S1\nS2\nS3" },
      { code: "CAB-1", quantity: "1", serials: "" },
    ]);
  });

  it("rechaza un serial repetido o con espacios sin cambiar las filas", () => {
    const { rows, last } = scanAll(["FG-40F", "S1", "s1"]);
    expect(last.kind).toBe("rejected");
    expect(rows).toMatchObject([{ quantity: "1", serials: "S1" }]);
    expect(scanAll(["FG-40F", "un texto"]).last.kind).toBe("rejected");
  });

  it("un código desconocido se crea; ya creado, suma como los demás", () => {
    expect(scanAll(["7501234567890"]).last).toEqual({
      kind: "new",
      code: "7501234567890",
    });
    const created = [{ ...EMPTY_ROW, code: "7501234567890", quantity: "1" }];
    expect(scanAll(["7501234567890"], created).rows).toMatchObject([
      { quantity: "2" },
    ]);
  });

  it("no pisa una cantidad que no es un número", () => {
    const start = [{ ...EMPTY_ROW, code: "CAB-1", quantity: "dos" }];
    expect(scanAll(["CAB-1"], start).last.kind).toBe("rejected");
  });
});
