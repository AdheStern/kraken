// src/features/search/queries/search-assets.ts
// Grupos «Activos» y «Piezas» de la búsqueda global (AGENTS.md §2.12): equipos por etiqueta, serial, modelo o
// nombre del equipo, y piezas por serial, hasta 5 por grupo. Sin costos.
// REGLA: pasa por scopeAssetQuery y scopeAssetComponentQuery (regla 7): cada quien encuentra lo que ve.
import type { SessionUser } from "@/server/authz/roles";
import {
  scopeAssetComponentQuery,
  scopeAssetQuery,
} from "@/server/authz/scope-asset-query";
import { prisma } from "@/server/db";
import type { SearchGroup } from "../types";

const TAKE = 5;

export async function searchAssets(
  user: SessionUser,
  query: string,
): Promise<SearchGroup[]> {
  const text = { contains: query, mode: "insensitive" as const };
  const [assets, pieces] = await Promise.all([
    prisma.asset.findMany({
      where: {
        AND: [
          scopeAssetQuery(user),
          {
            OR: [
              { tag: text },
              { serial: text },
              { model: text },
              { hostname: text },
            ],
          },
        ],
      },
      orderBy: { tag: "asc" },
      take: TAKE,
      select: {
        id: true,
        tag: true,
        brand: { select: { name: true } },
        model: true,
        category: { select: { name: true } },
      },
    }),
    prisma.assetComponent.findMany({
      where: { AND: [scopeAssetComponentQuery(user), { serial: text }] },
      orderBy: { serial: "asc" },
      take: TAKE,
      select: {
        id: true,
        serial: true,
        model: true,
        componentType: { select: { name: true } },
      },
    }),
  ]);
  return [
    {
      label: "Activos",
      items: assets.map((a) => ({
        id: a.id,
        label: a.tag,
        hint: [a.category.name, a.brand?.name, a.model]
          .filter(Boolean)
          .join(" · "),
        href: `/activos/${a.id}`,
      })),
    },
    {
      label: "Piezas",
      items: pieces.map((p) => ({
        id: p.id,
        label: p.serial ?? p.componentType.name,
        hint: [p.componentType.name, p.model].filter(Boolean).join(" · "),
        href: `/activos/piezas/${p.id}`,
      })),
    },
  ];
}
