// src/domain/dashboards/customer-wait-summary.ts
// Uso de la espera del cliente en los tickets resueltos del periodo, en total, por encargado y por cliente
// (AGENTS.md §2.7, §6, decisión 2026-12-12): qué parte de su vida pasaron en pausa y cuántas pausas empezaron con
// la resolución en riesgo; los de más pausas en riesgo primero.
import type { CustomerWait } from "../sla/customer-wait";
import { sharePct } from "./stats";

export type WaitTicketRow = {
  owner: { id: string; name: string } | null;
  customer: { id: string; name: string };
  wait: CustomerWait;
};

export type WaitGroup = {
  id: string;
  name: string;
  tickets: number;
  withPause: number;
  pausedPct: number | null;
  latePauses: number;
};

export type WaitSummary = {
  total: Omit<WaitGroup, "id" | "name">;
  byOwner: WaitGroup[];
  byCustomer: WaitGroup[];
};

const NO_OWNER = { id: "", name: "Sin encargado" };

export function summarizeCustomerWait(
  rows: readonly WaitTicketRow[],
): WaitSummary {
  const { id: _id, name: _name, ...total } = toGroup(NO_OWNER, rows);
  return {
    total,
    byOwner: groupBy(rows, (r) => r.owner ?? NO_OWNER),
    byCustomer: groupBy(rows, (r) => r.customer),
  };
}

function groupBy(
  rows: readonly WaitTicketRow[],
  keyOf: (row: WaitTicketRow) => { id: string; name: string },
): WaitGroup[] {
  const groups = new Map<
    string,
    { key: { id: string; name: string }; rows: WaitTicketRow[] }
  >();
  for (const row of rows) {
    const key = keyOf(row);
    const group = groups.get(key.id) ?? { key, rows: [] };
    group.rows.push(row);
    groups.set(key.id, group);
  }
  return [...groups.values()]
    .map((g) => toGroup(g.key, g.rows))
    .sort(
      (a, b) =>
        b.latePauses - a.latePauses ||
        (b.pausedPct ?? 0) - (a.pausedPct ?? 0) ||
        a.name.localeCompare(b.name, "es"),
    );
}

function toGroup(
  key: { id: string; name: string },
  rows: readonly WaitTicketRow[],
): WaitGroup {
  const sum = (pick: (w: CustomerWait) => number) =>
    rows.reduce((acc, r) => acc + pick(r.wait), 0);
  return {
    ...key,
    tickets: rows.length,
    withPause: rows.filter((r) => r.wait.pauses > 0).length,
    pausedPct: sharePct(
      sum((w) => w.pausedMinutes),
      sum((w) => w.lifeMinutes),
    ),
    latePauses: sum((w) => w.latePauses),
  };
}
