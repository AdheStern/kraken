// src/domain/tickets/fill-canned-response.ts
// Variables de las respuestas predefinidas y su reemplazo en el texto (AGENTS.md §2.6, decisión 2026-12-10).

// REGLA: lista cerrada; nunca horas, bolsas, montos ni costos (regla 12): el comentario puede ir al cliente.
export const CANNED_RESPONSE_VARIABLES = [
  "numero",
  "titulo",
  "cliente",
  "encargado",
  "estado",
] as const;

export type CannedResponseVariable = (typeof CANNED_RESPONSE_VARIABLES)[number];
export type CannedResponseValues = Record<CannedResponseVariable, string>;

const PLACEHOLDER = /\{\{([^{}]*)\}\}/g;

function isKnown(name: string): name is CannedResponseVariable {
  return (CANNED_RESPONSE_VARIABLES as readonly string[]).includes(name);
}

// POR QUÉ: una variable desconocida queda tal cual para que quien comenta la vea y la corrija a mano.
export function fillCannedResponse(
  body: string,
  values: CannedResponseValues,
): string {
  return body.replace(PLACEHOLDER, (match, raw: string) => {
    const name = raw.trim();
    return isKnown(name) ? values[name] : match;
  });
}

export function findUnknownVariables(body: string): string[] {
  const unknown = [...body.matchAll(PLACEHOLDER)]
    .map(([, raw]) => raw.trim())
    .filter((name) => !isKnown(name));
  return [...new Set(unknown)];
}
