// src/features/assets/components/device-link/unlinked-device-filters.tsx
// Buscador y filtros de «Sin enlazar» (AGENTS.md §2.12): texto (nombre, serial o usuario), fuente y motivo, en la
// URL para que se conserven al enlazar y recargar.
"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { UNLINKED_REASON_LABELS } from "./unlinked-reason-labels";

const SOURCES = [
  { id: "INTUNE", label: "Intune" },
  { id: "ENTRA", label: "Entra" },
];
const REASONS = Object.entries(UNLINKED_REASON_LABELS).map(([id, label]) => ({
  id,
  label,
}));
const SEARCH_DELAY_MS = 300;

export function UnlinkedDeviceFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [text, setText] = useState(params.get("q") ?? "");

  function update(key: string, value: string | null) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  }

  // POR QUÉ: buscar mientras se escribe, sin una petición por tecla.
  // biome-ignore lint/correctness/useExhaustiveDependencies: solo reacciona al texto.
  useEffect(() => {
    if (text.trim() === (params.get("q") ?? "")) return;
    const timer = setTimeout(() => update("q", text.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <search className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="relative sm:w-80">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Nombre, serial o usuario"
          aria-label="Buscar dispositivos sin enlazar"
          className="h-9 pl-9"
        />
      </div>
      <OptionSelect
        value={params.get("fuente")}
        options={SOURCES}
        emptyLabel="Intune y Entra"
        onValueChange={(v) => update("fuente", v)}
        className="sm:w-44"
        aria-label="Filtrar por fuente"
      />
      <OptionSelect
        value={params.get("motivo")}
        options={REASONS}
        emptyLabel="Todos los motivos"
        onValueChange={(v) => update("motivo", v)}
        className="sm:w-52"
        aria-label="Filtrar por motivo"
      />
    </search>
  );
}
