// src/features/assets/device-scan/to-asset-form-values.ts
// Lleva el borrador leído por el script de registro al formulario de alta: tipo de equipo, marcas del catálogo y
// piezas en sus ranuras (AGENTS.md §2.12). Lo que no encaja vuelve como aviso; las marcas que faltan, para elegirlas
// a mano (decisión 2026-12-05).
import { findBrandId } from "@/domain/assets/device-scan/guess-brand-name";
import type {
  DeviceDraft,
  DevicePieceCode,
} from "@/domain/assets/device-scan/to-device-draft";
import type { RegisterAssetInput } from "../schemas/register-asset-schema";
import type { AssetFormOptions, SlotOption } from "../types";

type Piece = NonNullable<RegisterAssetInput["components"]>[number];

export type ScannedFormValues = {
  values: RegisterAssetInput;
  // Marca leída que no está en el catálogo, por campo: "brandId" o "components.N.brandId".
  missingBrands: Record<string, string>;
  notes: string[];
};

const CATEGORY_NAME = { LAPTOP: "laptop", DESKTOP: "desktop" } as const;
const PIECE_NAME: Record<DevicePieceCode, string> = {
  CPU: "procesador",
  RAM: "memoria RAM",
  DISCO: "disco",
  BATERIA: "batería",
  GPU: "tarjeta de video",
};

export function toAssetFormValues(
  draft: DeviceDraft,
  options: AssetFormOptions,
  cityId: string,
): ScannedFormValues {
  const missingBrands: Record<string, string> = {};
  const notes: string[] = [];
  const brandId = (field: string, name: string | null) => {
    const id = findBrandId(name, options.brands);
    if (!id && name) missingBrands[field] = name;
    return id;
  };
  const category = options.categories.find(
    (c) => c.label.trim().toLowerCase() === CATEGORY_NAME[draft.kind],
  );
  if (!category)
    notes.push(
      `No hay un tipo de equipo «${CATEGORY_NAME[draft.kind]}» activo; elige la categoría y agrega las piezas a mano.`,
    );
  const components = category
    ? toPieces(draft, category.slots, notes).map((piece, index) => ({
        ...piece.row,
        brandId: brandId(`components.${index}.brandId`, piece.brandName),
      }))
    : [];
  return {
    values: {
      categoryId: category?.id ?? "",
      cityId,
      brandId: brandId("brandId", draft.brandName),
      model: draft.model ?? "",
      serial: draft.serial ?? "",
      capacityGb: null,
      purchasedOn: null,
      warrantyUntil: null,
      itProfile: { ...draft.itProfile, notes: null },
      components,
    },
    missingBrands,
    notes,
  };
}

// REGLA: cada tipo hasta el máximo de su ranura (§2.12); las ranuras sin lectura (el cargador) quedan vacías.
function toPieces(
  draft: DeviceDraft,
  slots: readonly SlotOption[],
  notes: string[],
): { row: Piece; brandName: string | null }[] {
  const rows: { row: Piece; brandName: string | null }[] = [];
  for (const slot of slots) {
    const read = draft.pieces.filter((p) => p.typeCode === slot.typeCode);
    if (read.length > slot.maxCount)
      notes.push(
        `Se leyeron ${read.length} piezas de ${slot.typeName} y la ranura admite ${slot.maxCount}; se agregaron las primeras.`,
      );
    const kept = read.slice(0, slot.maxCount);
    for (const piece of kept)
      rows.push({
        brandName: piece.brandName,
        row: {
          componentTypeId: slot.componentTypeId,
          brandId: null,
          model: piece.model ?? "",
          capacityGb: slot.hasCapacity ? piece.capacityGb : null,
          serial: piece.serial ?? "",
        },
      });
    if (kept.length === 0)
      rows.push({
        brandName: null,
        row: {
          componentTypeId: slot.componentTypeId,
          brandId: null,
          model: "",
          capacityGb: null,
          serial: "",
        },
      });
  }
  const known = new Set(slots.map((s) => s.typeCode));
  for (const piece of draft.pieces.filter((p) => !known.has(p.typeCode)))
    notes.push(
      `Este tipo de equipo no tiene ranura de ${PIECE_NAME[piece.typeCode]}; no se agregó «${piece.model ?? PIECE_NAME[piece.typeCode]}».`,
    );
  return rows;
}
