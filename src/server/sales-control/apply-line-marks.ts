// src/server/sales-control/apply-line-marks.ts
// Aplica el color de fila (ítems y notas) y los seriales (ítems) a las líneas de una versión en cualquier estado y
// copia lo que cambió a la línea del mismo linaje de la versión siguiente aún sin aprobar (AGENTS.md §2.3,
// decisión 2026-12-02).
import type { Tx } from "@/server/db";
import { findFollowingVersion } from "./find-following-version";

export type LineMarksRecord = {
  id: string;
  color: string | null;
  serials: string[];
};
type MarksPatch = Partial<Omit<LineMarksRecord, "id">>;
type Change = { before: LineMarksRecord; after: LineMarksRecord };
export type LineMarksResult =
  | { ok: true; changes: Change[] }
  | { ok: false; message: string };

export async function applyLineMarks(
  tx: Tx,
  cvId: string,
  versionId: string,
  records: LineMarksRecord[],
): Promise<LineMarksResult> {
  const current = await tx.cvLine.findMany({
    where: { versionId, id: { in: records.map((r) => r.id) } },
    include: { serials: { orderBy: { id: "asc" } } },
  });
  const byId = new Map(current.map((line) => [line.id, line]));
  const following = await findFollowingVersion(tx, cvId, versionId);
  const changes: Change[] = [];
  for (const record of records) {
    const line = byId.get(record.id);
    if (!line)
      return { ok: false, message: "Una de las líneas ya no está en el CV." };
    if (line.kind === "NOTA" && record.serials.length > 0)
      return { ok: false, message: "Las notas no llevan seriales." };
    const before = {
      id: line.id,
      color: line.color,
      serials: line.serials.map((s) => s.serial),
    };
    const after = { ...record, serials: [...new Set(record.serials)] };
    const patch = diff(before, after);
    if (Object.keys(patch).length === 0) continue;
    changes.push({ before, after });
    // TRAMPA: en serie; dentro de una transacción el cliente usa una sola conexión y pg@9 rechaza consultas en paralelo.
    await writePatch(tx, line.id, patch);
    if (!following) continue;
    // POR QUÉ: a la versión siguiente solo viaja lo que cambió, para no pisar lo que su autor editó.
    const target = await tx.cvLine.findFirst({
      where: {
        versionId: following.id,
        originLineId: line.originLineId ?? line.id,
        kind: line.kind,
      },
      select: { id: true },
    });
    if (target) await writePatch(tx, target.id, patch);
  }
  return { ok: true, changes };
}

async function writePatch(tx: Tx, lineId: string, patch: MarksPatch) {
  if (patch.color !== undefined)
    await tx.cvLine.update({
      where: { id: lineId },
      data: { color: patch.color },
    });
  if (!patch.serials) return;
  await tx.cvLineSerial.deleteMany({ where: { lineId } });
  await tx.cvLineSerial.createMany({
    data: patch.serials.map((serial) => ({ lineId, serial })),
  });
}

function diff(before: LineMarksRecord, after: LineMarksRecord): MarksPatch {
  const patch: MarksPatch = {};
  if (before.color !== after.color) patch.color = after.color;
  if (before.serials.join("\n") !== after.serials.join("\n"))
    patch.serials = after.serials;
  return patch;
}
