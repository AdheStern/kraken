// src/features/assets/components/device-link/unlinked-reason-labels.ts
// Por qué la sincronización no enlazó un dispositivo (AGENTS.md §2.12): textos de la lista y del filtro.
import type { UnlinkedDeviceRow } from "../../unlinked-device-types";

export const UNLINKED_REASON_LABELS: Record<
  UnlinkedDeviceRow["reason"],
  string
> = {
  SIN_COINCIDENCIA: "Sin coincidencia",
  VARIAS_COINCIDENCIAS: "Varias coincidencias",
};
