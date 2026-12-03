// src/features/assets/components/asset-import-editor.tsx
// Carga inicial de equipos: se pega la planilla, se ve en vivo qué filas están bien y cuáles no (el mismo parser que
// usa el servidor) y se carga; vuelve la etiqueta o el error de cada fila (AGENTS.md §2.12). Solo TI.
"use client";

import { LoaderCircle, Upload } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  IMPORT_COLUMNS,
  parseAssetImportRows,
} from "@/domain/assets/parse-asset-import-rows";
import type { ActionResult } from "@/lib/action-result";
import { importAssets } from "../actions/import-assets";

type Results =
  Awaited<ReturnType<typeof importAssets>> extends ActionResult<infer T>
    ? T
    : never;

export function AssetImportEditor() {
  const [text, setText] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Results | null>(null);
  const { rows, issues } = parseAssetImportRows(text);

  async function load() {
    setIsPending(true);
    setError(null);
    const result = await importAssets({ text });
    setIsPending(false);
    if (!result.ok) return setError(result.error.message);
    setResults(result.data);
    setText("");
  }

  return (
    <div className="grid gap-4">
      <section
        className="kr-surface grid gap-3 rounded-xl p-4"
        aria-label="Pegar desde Excel"
      >
        <p className="text-sm text-muted-foreground">
          Columnas, en este orden (la primera fila puede ser el encabezado):{" "}
          <span className="text-foreground">{IMPORT_COLUMNS.join(" · ")}</span>.
          RAM y discos van como 8+8; el correo, si alguien ya tiene el equipo.
        </p>
        <Textarea
          aria-label="Filas pegadas desde Excel"
          rows={10}
          className="font-mono text-xs"
          placeholder={
            "Laptop\tLP\tDell\tLatitude 5440\t5CG1234\tLP-ANA-01\tWindows 11\tSí\ti5-1135G7\t8+8\t512\tana@dima.com.bo"
          }
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setResults(null);
          }}
        />
        {issues.map((issue) => (
          <p key={issue.row} role="alert" className="text-sm text-destructive">
            Fila {issue.row}: {issue.message}
          </p>
        ))}
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <Button
          className="w-fit"
          onClick={load}
          disabled={isPending || rows.length === 0 || issues.length > 0}
        >
          {isPending ? (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          ) : (
            <Upload aria-hidden="true" />
          )}
          Cargar {rows.length} {rows.length === 1 ? "equipo" : "equipos"}
        </Button>
      </section>
      {results && (
        <section
          className="kr-solid rounded-xl p-4"
          aria-label="Resultado de la carga"
        >
          <p className="mb-2 text-sm font-medium">
            {results.filter((r) => r.tag).length} cargados ·{" "}
            {results.filter((r) => r.error).length} con error
          </p>
          <ul className="grid gap-1 text-sm">
            {results.map((r) => (
              <li key={r.row}>
                Fila {r.row}:{" "}
                {r.tag ? (
                  <Link
                    href={`/activos?q=${r.tag}`}
                    className="font-mono underline-offset-4 hover:underline"
                  >
                    {r.tag}
                  </Link>
                ) : (
                  <span className="text-destructive">{r.error}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
