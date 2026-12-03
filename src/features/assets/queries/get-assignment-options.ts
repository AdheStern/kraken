// src/features/assets/queries/get-assignment-options.ts
// Opciones para entregar o devolver un equipo: el personal activo de DIMA y los almacenes generales activos
// (AGENTS.md §2.12). Solo para TI: la página no la llama a quien no opera activos.
import { prisma } from "@/server/db";
import type { AssignmentOptions } from "../types";

export async function getAssignmentOptions(): Promise<AssignmentOptions> {
  const [people, warehouses] = await Promise.all([
    prisma.userProfile.findMany({
      // REGLA: una cuenta del portal de clientes nunca recibe activos (§2.11).
      where: { isActive: true, customerId: null, roles: { some: {} } },
      select: {
        userId: true,
        jobTitle: true,
        user: { select: { name: true, image: true } },
      },
      orderBy: { user: { name: "asc" } },
    }),
    prisma.assetWarehouse.findMany({
      where: { kind: "GENERAL", isActive: true },
      select: { id: true, name: true, cityId: true },
      orderBy: { name: "asc" },
    }),
  ]);
  return {
    people: people.map((p) => ({
      id: p.userId,
      label: p.user.name,
      hint: p.jobTitle ?? undefined,
      image: p.user.image,
    })),
    warehouses: warehouses.map((w) => ({
      id: w.id,
      label: w.name,
      cityId: w.cityId,
    })),
  };
}
