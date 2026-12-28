// src/server/assets/register-asset-intake.ts
// Da de alta los equipos de un ingreso, uno por serial, con la misma regla del alta individual (AGENTS.md §2.12).
// Todo o nada: corre en la transacción de quien llama.
import type { Tx } from "@/server/db";
import { registerAsset } from "./register-asset";

export type IntakeLot = {
  categoryId: string;
  brandId: string | null;
  model: string | null;
  capacityGb: number | null;
  purchasedOn: string | null;
  warrantyUntil: string | null;
  serials: string[];
};

export async function registerAssetIntake(
  tx: Tx,
  actorId: string,
  data: { cityId: string; lots: readonly IntakeLot[] },
): Promise<{ tag: string; serial: string }[]> {
  const created: { tag: string; serial: string }[] = [];
  for (const { serials, ...lot } of data.lots)
    for (const serial of serials) {
      const { tag } = await registerAsset(tx, actorId, {
        ...lot,
        cityId: data.cityId,
        serial,
        components: [],
      });
      created.push({ tag, serial });
    }
  return created;
}
