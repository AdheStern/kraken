// src/features/tickets/components/upload-each.ts
// Sube los adjuntos elegidos en un alta (ticket o solicitud) uno tras otro y devuelve los nombres que fallaron
// (AGENTS.md §2.6, ADR-16).
import type { ActionResult } from "@/lib/action-result";

// TRAMPA: en serie; varios archivos de 20 MB en paralelo saturan la subida y el límite de la action.
export async function uploadEach(
  files: File[],
  upload: (file: File) => Promise<ActionResult<unknown>>,
): Promise<string[]> {
  const failed: string[] = [];
  for (const file of files) {
    const result = await upload(file);
    if (!result.ok) failed.push(file.name);
  }
  return failed;
}
