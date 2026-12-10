// src/features/tickets/queries/list-canned-responses.ts
// Respuestas predefinidas que el usuario gestiona, para su lista en Administración (AGENTS.md §2.6, regla 7).
import { scopeCannedResponseQuery } from "@/server/authz/canned-response-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { prisma } from "@/server/db";

export type CannedResponseRow = {
  id: string;
  areaName: string;
  name: string;
  body: string;
  isPublic: boolean;
  isActive: boolean;
};

export async function listCannedResponses(
  user: SessionUser,
): Promise<CannedResponseRow[]> {
  const rows = await prisma.cannedResponse.findMany({
    where: scopeCannedResponseQuery(user),
    orderBy: [{ area: { name: "asc" } }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      body: true,
      isPublic: true,
      isActive: true,
      area: { select: { name: true } },
    },
  });
  return rows.map(({ area, ...row }) => ({ ...row, areaName: area.name }));
}
