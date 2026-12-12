// src/features/sla/queries/get-sla-policies.ts
// Grilla de políticas de SLA generales por modalidad y prioridad, con las que faltan vacías (AGENTS.md §2.7); y la de
// un cliente, cada fila con la general que la respalda (decisión 2026-12-12).
import { prisma } from "@/server/db";
import type { CustomerSlaRow, SlaPolicyRow } from "../types";

const MODALITIES = ["H8X5", "H24X7"] as const;
const PRIORITIES = ["CRITICA", "ALTA", "MEDIA", "BAJA"] as const;

export async function getSlaPolicies(): Promise<SlaPolicyRow[]> {
  return toGrid(
    await prisma.slaPolicy.findMany({ where: { customerId: null } }),
  );
}

export async function getCustomerSlaPolicies(
  customerId: string,
): Promise<CustomerSlaRow[]> {
  const [general, own] = await Promise.all([
    getSlaPolicies(),
    prisma.slaPolicy.findMany({ where: { customerId } }),
  ]);
  return toGrid(own).map((row, i) => ({ ...row, general: general[i] }));
}

type StoredPolicy = {
  modality: string;
  priority: string;
  firstResponseMinutes: number;
  resolutionMinutes: number;
  isActive: boolean;
};

function toGrid(policies: readonly StoredPolicy[]): SlaPolicyRow[] {
  return MODALITIES.flatMap((modality) =>
    PRIORITIES.map((priority) => {
      const found = policies.find(
        (p) => p.modality === modality && p.priority === priority,
      );
      return {
        modality,
        priority,
        firstResponseMinutes: found?.firstResponseMinutes ?? null,
        resolutionMinutes: found?.resolutionMinutes ?? null,
        isActive: found?.isActive ?? false,
      };
    }),
  );
}
