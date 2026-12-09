// src/features/sales-control/queries/list-customer-installed-base.ts
// Base instalada de un cliente: líneas de la versión aprobada vigente de sus CV con seriales o vigencia, sin
// montos (decisión 2026-12-09). La ve quien ve el CV: alcance de scopeCvQuery (regla 7, regla 12).
import { toBusinessDate } from "@/domain/calendar/business-date";
import type { Clock } from "@/domain/clock";
import { toCvVersionLabel } from "@/domain/sales-control/cv-code";
import {
  type CoverageState,
  toCoverageState,
} from "@/domain/sales-control/installed-base";
import type { SessionUser } from "@/server/authz/roles";
import { scopeCvQuery } from "@/server/authz/scope-cv-query";
import { systemClock } from "@/server/clock";
import { prisma } from "@/server/db";

export type InstalledBaseItem = CoverageState & {
  lineId: string;
  cvId: string;
  cvLabel: string;
  code: string | null;
  description: string;
  technology: { id: string; name: string } | null;
  quantity: string | null;
  serials: string[];
  coverageStart: string | null;
  coverageEnd: string | null;
};

export async function listCustomerInstalledBase(
  user: SessionUser,
  customerId: string,
  clock: Clock = systemClock,
): Promise<InstalledBaseItem[]> {
  const today = toBusinessDate(clock.now());
  const lines = await prisma.cvLine.findMany({
    where: {
      kind: "ITEM",
      OR: [{ serials: { some: {} } }, { coverageEnd: { not: null } }],
      version: {
        status: "APROBADA",
        cv: {
          AND: [
            scopeCvQuery(user),
            { customerId, isOpeningBalance: false, voidedAt: null },
          ],
        },
      },
    },
    orderBy: [{ coverageEnd: { sort: "asc", nulls: "last" } }, { id: "asc" }],
    select: {
      id: true,
      code: true,
      description: true,
      quantity: true,
      coverageStart: true,
      coverageEnd: true,
      technology: { select: { id: true, name: true } },
      serials: { select: { serial: true }, orderBy: { serial: "asc" } },
      version: {
        select: { number: true, cv: { select: { id: true, code: true } } },
      },
    },
  });
  return lines.map((line) => {
    const coverageStart = toDate(line.coverageStart);
    const coverageEnd = toDate(line.coverageEnd);
    return {
      ...toCoverageState(today, coverageStart, coverageEnd),
      lineId: line.id,
      cvId: line.version.cv.id,
      cvLabel: toCvVersionLabel(line.version.cv.code, line.version.number),
      code: line.code,
      description: line.description,
      technology: line.technology,
      quantity: line.quantity?.toString() ?? null,
      serials: line.serials.map((s) => s.serial),
      coverageStart,
      coverageEnd,
    };
  });
}

function toDate(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}
