// src/domain/sales-control/parse-item-selection.ts
// Interpreta una selección de ítems escrita como en la grilla del CV: «1-3, 5, 7.1» (decisión 2026-12-02). Un número
// es ese ítem (un subítem se escribe 7.1); «A-B» va del ítem A al B en el orden de la grilla, ambos incluidos, con
// los subítems que caen entre ellos. Separa con coma, punto y coma o espacio.

export type ItemSelection =
  | { ok: true; labels: string[] }
  | { ok: false; message: string };

const LABEL = /^\d+(\.\d+)?$/;

/** `labels` son los números de ítem en el orden de la grilla (sin notas). */
export function parseItemSelection(
  text: string,
  labels: readonly string[],
): ItemSelection {
  const tokens = text.split(/[,;\s]+/).filter((token) => token !== "");
  if (tokens.length === 0)
    return { ok: false, message: "Escribe los ítems, por ejemplo 1-3, 5." };
  const picked = new Set<string>();
  for (const token of tokens) {
    const range = toRange(token, labels);
    if (!range.ok) return range;
    for (const label of range.labels) picked.add(label);
  }
  return { ok: true, labels: labels.filter((label) => picked.has(label)) };
}

function toRange(token: string, labels: readonly string[]): ItemSelection {
  const [from, to = from, extra] = token.split("-");
  if (extra !== undefined || !from || !LABEL.test(from) || !LABEL.test(to))
    return { ok: false, message: `«${token}» no es un ítem ni un rango.` };
  const start = labels.indexOf(from);
  const end = labels.indexOf(to);
  const missing = start < 0 ? from : end < 0 ? to : null;
  if (missing) return { ok: false, message: `No hay un ítem ${missing}.` };
  if (end < start)
    return { ok: false, message: `El rango ${token} va al revés.` };
  return { ok: true, labels: labels.slice(start, end + 1) };
}
