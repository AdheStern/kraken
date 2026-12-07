// src/server/sales-control/cv-version-people.ts
// Personas de una versión de CV: vendedores, preventa y postventa, cada uno en su tabla puente (AGENTS.md §2.1,
// decisión 2026-12-07). Las leen, reemplazan y copian a otra versión de la misma forma.
import type { Tx } from "@/server/db";

export type CvVersionPeople = {
  sellerIds: string[];
  presalesIds: string[];
  postsalesIds: string[];
};

export const PEOPLE_SELECT = {
  sellers: { select: { userId: true } },
  presales: { select: { userId: true } },
  postsales: { select: { userId: true } },
} as const;

type PeopleRows = Record<keyof typeof PEOPLE_SELECT, { userId: string }[]>;

export function toPeople(rows: PeopleRows): CvVersionPeople {
  return {
    sellerIds: rows.sellers.map((r) => r.userId),
    presalesIds: rows.presales.map((r) => r.userId),
    postsalesIds: rows.postsales.map((r) => r.userId),
  };
}

// Datos anidados para crear una versión con sus personas.
export function peopleCreate(people: CvVersionPeople) {
  const rows = (ids: string[]) => ({
    create: [...new Set(ids)].map((userId) => ({ userId })),
  });
  return {
    sellers: rows(people.sellerIds),
    presales: rows(people.presalesIds),
    postsales: rows(people.postsalesIds),
  };
}

export async function replacePeople(
  tx: Tx,
  versionId: string,
  people: Partial<CvVersionPeople>,
) {
  const rows = (ids: string[]) =>
    [...new Set(ids)].map((userId) => ({ versionId, userId }));
  if (people.sellerIds) {
    await tx.cvVersionSeller.deleteMany({ where: { versionId } });
    await tx.cvVersionSeller.createMany({ data: rows(people.sellerIds) });
  }
  if (people.presalesIds) {
    await tx.cvVersionPresales.deleteMany({ where: { versionId } });
    await tx.cvVersionPresales.createMany({ data: rows(people.presalesIds) });
  }
  if (people.postsalesIds) {
    await tx.cvVersionPostsales.deleteMany({ where: { versionId } });
    await tx.cvVersionPostsales.createMany({ data: rows(people.postsalesIds) });
  }
}

// Las listas que cambiaron, comparadas sin orden ni repetidos; vacío si ninguna.
export function changedPeople(
  before: CvVersionPeople,
  after: CvVersionPeople,
): Partial<CvVersionPeople> {
  const key = (ids: string[]) => [...new Set(ids)].sort().join(",");
  return Object.fromEntries(
    (Object.keys(after) as (keyof CvVersionPeople)[])
      .filter((k) => key(before[k]) !== key(after[k]))
      .map((k) => [k, after[k]]),
  );
}
