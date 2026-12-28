// src/features/assets/components/intake/asset-intake.ts
// Lotes de un ingreso de activos en pantalla: los datos comunes de unos equipos iguales y sus seriales leídos
// (AGENTS.md §2.12, decisión 2026-12-28). Puro.

export type IntakeLot = {
  key: string;
  categoryId: string;
  brandId: string | null;
  model: string;
  capacityGb: string;
  purchasedOn: string;
  warrantyUntil: string;
  serials: string[];
};

export const EMPTY_LOT: Omit<IntakeLot, "key"> = {
  categoryId: "",
  brandId: null,
  model: "",
  capacityGb: "",
  purchasedOn: "",
  warrantyUntil: "",
  serials: [],
};

export type IntakeScan =
  | { ok: true; lots: IntakeLot[]; serial: string; message: string }
  | { ok: false; message: string };

// REGLA: un serial es un solo equipo; no se repite en ningún lote del ingreso (§2.12).
export function addIntakeSerial(
  lots: readonly IntakeLot[],
  activeKey: string,
  text: string,
): IntakeScan {
  const serial = text.trim();
  const lot = lots.find((l) => l.key === activeKey);
  if (!serial) return { ok: false, message: "Escanea o escribe un serial." };
  if (!lot?.categoryId)
    return {
      ok: false,
      message: "Elige primero la categoría; después escanea los seriales.",
    };
  if (serial.length > 80)
    return { ok: false, message: "Ese código es muy largo para un serial." };
  const upper = serial.toUpperCase();
  if (lots.some((l) => l.serials.some((s) => s.toUpperCase() === upper)))
    return { ok: false, message: `El serial ${serial} ya está en el ingreso.` };
  const serials = [...lot.serials, serial];
  return {
    ok: true,
    serial,
    lots: lots.map((l) => (l === lot ? { ...l, serials } : l)),
    message: `Serial ${serial} · ${serials.length} en este modelo`,
  };
}

export function removeIntakeSerial(
  lots: readonly IntakeLot[],
  serial: string,
): IntakeLot[] {
  return lots.map((l) => ({
    ...l,
    serials: l.serials.filter((s) => s !== serial),
  }));
}

export function toIntakeInput(cityId: string, lots: readonly IntakeLot[]) {
  return {
    cityId,
    lots: lots
      .filter((l) => l.serials.length > 0)
      .map(({ key: _key, ...lot }) => ({
        ...lot,
        capacityGb: lot.capacityGb ? Number(lot.capacityGb) : null,
        purchasedOn: lot.purchasedOn || null,
        warrantyUntil: lot.warrantyUntil || null,
      })),
  };
}
