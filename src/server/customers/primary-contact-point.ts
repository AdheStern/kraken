// src/server/customers/primary-contact-point.ts
// La entrada principal de una lista de correos o teléfonos guardada (decisión 2026-12-01), para el código de
// src/server que no importa de features. La forma de la lista la valida contactPointsSchema al guardar.

export function primaryContactPoint(list: unknown): string | null {
  if (!Array.isArray(list)) return null;
  const entries = list.filter(
    (e): e is { value: string; isPrimary?: boolean } =>
      typeof e === "object" && e !== null && typeof e.value === "string",
  );
  return (entries.find((e) => e.isPrimary) ?? entries[0])?.value ?? null;
}
