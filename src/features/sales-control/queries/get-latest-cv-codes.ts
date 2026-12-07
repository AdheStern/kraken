// src/features/sales-control/queries/get-latest-cv-codes.ts
// Último código de CV asignado en el año de negocio, por ciudad, como guía para todo el que lista CV
// (AGENTS.md §2.1, decisión 2026-12-07): solo el código, sin título, cliente ni montos.
import { toBusinessYear } from "@/domain/calendar/business-date";
import { toCvCode } from "@/domain/sales-control/cv-code";
import { systemClock } from "@/server/clock";
import { prisma } from "@/server/db";

// POR QUÉ: lee cv.numerador, no cv.cv: el correlativo es global por ciudad y año, y el número solo no revela
// nada del CV ajeno, así que no pasa por scopeCvQuery (decisión 2026-12-07). Incluye anulados: no se reutilizan.
export async function getLatestCvCodes(): Promise<string[]> {
  const year = toBusinessYear(systemClock.now());
  const counters = await prisma.cvCounter.findMany({
    where: { year, lastNumber: { gte: 1 } },
    select: { lastNumber: true, city: { select: { code: true } } },
    orderBy: { city: { code: "asc" } },
  });
  return counters.map((c) =>
    toCvCode({ number: c.lastNumber, cityCode: c.city.code, year }),
  );
}
