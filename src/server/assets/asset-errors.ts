// src/server/assets/asset-errors.ts
// Errores de reglas del inventario de activos (AGENTS.md §2.12); toActionError los traduce sin perder el texto.
import type { ErrorCode } from "@/lib/action-result";

export class AssetRuleError extends Error {
  constructor(
    readonly code: Extract<
      ErrorCode,
      "VALIDATION" | "INVALID_STATE" | "NOT_FOUND" | "CONFLICT"
    >,
    message: string,
  ) {
    super(message);
    this.name = "AssetRuleError";
  }
}
