// src/domain/assets/validate-workshop-operation.ts
// Valida una operación de taller completa (intercambio de piezas entre equipos y almacenes) y devuelve los
// movimientos a registrar, o todos sus errores. Regla normativa: AGENTS.md §2.12 y caso ACTIVOS-01.

export type WorkshopLocation = { kind: "WAREHOUSE" | "ASSET"; id: string };

export type WorkshopAsset = {
  id: string;
  tag: string;
  isDisposed: boolean;
  // Máximo de piezas por código de tipo (CPU, RAM…); un tipo ausente no se admite.
  slots: Readonly<Record<string, number>>;
};

export type WorkshopComponent = {
  id: string;
  label: string;
  typeCode: string;
  typeName: string;
  location: WorkshopLocation;
};

export type WorkshopMove = {
  componentId: string;
  from: WorkshopLocation;
  to: WorkshopLocation;
};

export type PlannedMove = WorkshopMove & { kind: "INSTALACION" | "RETIRO" };

export type WorkshopInput = {
  assets: readonly WorkshopAsset[];
  components: readonly WorkshopComponent[];
  moves: readonly WorkshopMove[];
};

export type WorkshopResult =
  | { ok: true; moves: PlannedMove[] }
  | { ok: false; errors: string[] };

// REGLA: la operación se valida entera; si una parte falla no se registra nada (§2.12).
export function validateWorkshopOperation(
  input: WorkshopInput,
): WorkshopResult {
  if (input.moves.length === 0)
    return { ok: false, errors: ["Agrega al menos un movimiento de pieza."] };
  const assets = new Map(input.assets.map((asset) => [asset.id, asset]));
  const components = new Map(input.components.map((c) => [c.id, c]));
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const move of input.moves) {
    const component = components.get(move.componentId);
    if (!component) {
      errors.push(
        "Una de las piezas ya no existe; vuelve a cargar la pantalla.",
      );
      continue;
    }
    if (seen.has(component.id))
      errors.push(`${component.label}: aparece en más de un movimiento.`);
    seen.add(component.id);
    errors.push(...checkMove(move, component, assets));
  }
  if (errors.length === 0) errors.push(...checkSlots(input, assets));
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, moves: input.moves.map(toPlannedMove) };
}

function checkMove(
  move: WorkshopMove,
  component: WorkshopComponent,
  assets: ReadonlyMap<string, WorkshopAsset>,
): string[] {
  const errors: string[] = [];
  const name = component.label;
  if (!sameLocation(move.from, component.location))
    errors.push(`${name}: no está donde indica el movimiento.`);
  if (sameLocation(move.from, move.to))
    errors.push(`${name}: el origen y el destino son el mismo.`);
  if (move.from.kind === "WAREHOUSE" && move.to.kind === "WAREHOUSE")
    errors.push(
      `${name}: pasar entre almacenes es un traspaso, no una operación de taller.`,
    );
  for (const place of [move.from, move.to]) {
    if (place.kind !== "ASSET") continue;
    const asset = assets.get(place.id);
    if (!asset) errors.push(`${name}: el equipo indicado no existe.`);
    else if (asset.isDisposed) errors.push(`${asset.tag}: está dado de baja.`);
  }
  return errors;
}

function checkSlots(
  input: WorkshopInput,
  assets: ReadonlyMap<string, WorkshopAsset>,
): string[] {
  const finalPlace = new Map(input.components.map((c) => [c.id, c.location]));
  for (const move of input.moves) finalPlace.set(move.componentId, move.to);
  const touched = new Set(
    input.moves.filter((m) => m.to.kind === "ASSET").map((m) => m.to.id),
  );
  const errors: string[] = [];
  for (const assetId of touched) {
    const asset = assets.get(assetId);
    if (!asset) continue;
    const installed = input.components.filter((c) => {
      const place = finalPlace.get(c.id);
      return place?.kind === "ASSET" && place.id === assetId;
    });
    errors.push(...slotErrors(asset, installed));
  }
  return errors;
}

function slotErrors(
  asset: WorkshopAsset,
  installed: readonly WorkshopComponent[],
): string[] {
  const counts = new Map<string, { name: string; count: number }>();
  for (const c of installed) {
    const entry = counts.get(c.typeCode) ?? { name: c.typeName, count: 0 };
    counts.set(c.typeCode, { ...entry, count: entry.count + 1 });
  }
  const errors: string[] = [];
  for (const [typeCode, { name, count }] of counts) {
    const max = asset.slots[typeCode] ?? 0;
    if (max === 0) errors.push(`${asset.tag}: no admite ${name}.`);
    else if (count > max)
      errors.push(
        `${asset.tag}: ranura ${name} excedida (${count} de ${max}).`,
      );
  }
  return errors;
}

function toPlannedMove(move: WorkshopMove): PlannedMove {
  return { ...move, kind: move.to.kind === "ASSET" ? "INSTALACION" : "RETIRO" };
}

function sameLocation(a: WorkshopLocation, b: WorkshopLocation): boolean {
  return a.kind === b.kind && a.id === b.id;
}
