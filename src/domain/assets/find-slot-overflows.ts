// src/domain/assets/find-slot-overflows.ts
// Compara las piezas de un equipo con las ranuras de su categoría (AGENTS.md §2.12). La usan el alta de un
// equipo con sus piezas y la operación de taller.

export type SlotPiece = { typeCode: string; typeName: string };

// `slots`: máximo por código de tipo; un tipo ausente no se admite.
export function findSlotOverflows(
  tag: string,
  slots: Readonly<Record<string, number>>,
  pieces: readonly SlotPiece[],
): string[] {
  const counts = new Map<string, { name: string; count: number }>();
  for (const piece of pieces) {
    const entry = counts.get(piece.typeCode) ?? {
      name: piece.typeName,
      count: 0,
    };
    counts.set(piece.typeCode, { ...entry, count: entry.count + 1 });
  }
  const errors: string[] = [];
  for (const [typeCode, { name, count }] of counts) {
    const max = slots[typeCode] ?? 0;
    if (max === 0) errors.push(`${tag}: no admite ${name}.`);
    else if (count > max)
      errors.push(`${tag}: ranura ${name} excedida (${count} de ${max}).`);
  }
  return errors;
}
