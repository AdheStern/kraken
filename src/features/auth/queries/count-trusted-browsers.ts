// src/features/auth/queries/count-trusted-browsers.ts
// Cuántos navegadores de confianza vigentes tiene la cuenta de la sesión (AGENTS.md ADR-05, §2.11).
import { prisma } from "@/server/db";
import { countTrustedBrowsers as count } from "@/server/security/second-factor/trusted-browsers";

export function countOwnTrustedBrowsers(userId: string): Promise<number> {
  return count(prisma, userId, new Date());
}
