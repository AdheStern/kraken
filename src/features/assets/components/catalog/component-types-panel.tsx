// src/features/assets/components/catalog/component-types-panel.tsx
// Tipos de pieza (procesador, RAM, disco, cargador…): alta con código y si llevan capacidad en GB
// (AGENTS.md §2.12). Solo TI.
"use client";

import { LoaderCircle, Plus } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { upsertComponentType } from "../../actions/upsert-component-type";
import type { AssetCatalogs } from "../../types";
import { useAssetAction } from "../use-asset-action";

export function ComponentTypesPanel({
  types,
}: {
  types: AssetCatalogs["componentTypes"];
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [hasCapacity, setHasCapacity] = useState(false);
  const { run, isPending, error } = useAssetAction();

  async function create() {
    if (
      await run(() =>
        upsertComponentType({ id: null, code, name, hasCapacity }),
      )
    ) {
      setCode("");
      setName("");
      setHasCapacity(false);
    }
  }

  return (
    <section
      className="kr-surface grid gap-3 rounded-xl p-4"
      aria-labelledby="tipos-pieza"
    >
      <h2 id="tipos-pieza" className="text-sm font-medium">
        Tipos de pieza
      </h2>
      <ul className="flex flex-wrap gap-2">
        {types.map((t) => (
          <li key={t.id}>
            <Badge variant="outline">
              {t.name} · {t.code}
              {t.hasCapacity && " · GB"}
            </Badge>
          </li>
        ))}
      </ul>
      <div className="grid gap-2 sm:grid-cols-[8rem_1fr_auto_auto] sm:items-center">
        <Input
          aria-label="Código de la pieza"
          placeholder="GPU"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <Input
          aria-label="Nombre de la pieza"
          placeholder="Tarjeta de video"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="flex items-center gap-2 text-sm">
          <Checkbox
            id="pieza-gb"
            checked={hasCapacity}
            onCheckedChange={(on) => setHasCapacity(on === true)}
          />
          <label htmlFor="pieza-gb">Capacidad en GB</label>
        </div>
        <Button
          onClick={create}
          disabled={isPending || code.length < 2 || name.trim().length < 2}
        >
          {isPending ? (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          ) : (
            <Plus aria-hidden="true" />
          )}
          Agregar
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
