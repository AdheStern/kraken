// src/domain/sla/customer-wait.ts
// Uso de la espera del cliente en un ticket (AGENTS.md §2.7, decisión 2026-12-12): cuánto de su vida pasó en
// EN_ESPERA_CLIENTE, cuántas pausas tuvo y cuántas empezaron con el reloj de resolución ya en riesgo, la señal de
// que la pausa se usó para no incumplir.
import { computeSla, type SlaInput } from "./compute-sla";

const MINUTE_MS = 60_000;

export type CustomerWait = {
  lifeMinutes: number;
  pausedMinutes: number;
  pauses: number;
  // Pausas que empezaron con la resolución en sla.alerta_pct o más.
  latePauses: number;
};

type WaitInput = Omit<SlaInput, "firstPublicCommentAt" | "now"> & {
  resolvedAt: Date;
};

// POR QUÉ: el tiempo en pausa es de calendario, el que vive el cliente; el riesgo al pausar se mide con el mismo
// reloj del SLA (computeSla), cortado en el momento de la pausa.
export function toCustomerWait(
  input: WaitInput,
  alertPct: number,
): CustomerWait {
  const events = [...input.events]
    .filter((e) => e.at <= input.resolvedAt)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  if (events.length === 0)
    return { lifeMinutes: 0, pausedMinutes: 0, pauses: 0, latePauses: 0 };
  // REGLA: la vida de un ticket programado empieza en su fecha (§2.6).
  const start = Math.max(
    events[0].at.getTime(),
    input.scheduledFor?.getTime() ?? 0,
  );
  let pausedMs = 0;
  let pauses = 0;
  let latePauses = 0;
  events.forEach((event, i) => {
    if (event.to !== "EN_ESPERA_CLIENTE") return;
    if (events[i - 1]?.to === "EN_ESPERA_CLIENTE") return;
    pauses += 1;
    const end = events[i + 1]?.at ?? input.resolvedAt;
    pausedMs += Math.max(
      0,
      end.getTime() - Math.max(event.at.getTime(), start),
    );
    if (resolutionPctAt(input, events.slice(0, i), event.at) >= alertPct)
      latePauses += 1;
  });
  const lifeMs = Math.max(0, input.resolvedAt.getTime() - start);
  return {
    lifeMinutes: Math.floor(lifeMs / MINUTE_MS),
    pausedMinutes: Math.floor(pausedMs / MINUTE_MS),
    pauses,
    latePauses,
  };
}

function resolutionPctAt(
  input: WaitInput,
  before: WaitInput["events"],
  at: Date,
): number {
  if (before.length === 0) return 0;
  const [, resolution] = computeSla({
    ...input,
    events: before,
    firstPublicCommentAt: null,
    now: at,
  });
  return resolution.pct;
}
