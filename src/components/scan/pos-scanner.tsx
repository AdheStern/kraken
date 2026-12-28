// src/components/scan/pos-scanner.tsx
// Campo de escaneo del POS, los ingresos y los activos: el lector actúa como teclado y termina con Enter, o se lee con la cámara; tras cada
// lectura dice qué entró o por qué no, y el foco vuelve al campo.
"use client";

import { ScanLine } from "lucide-react";
import { type RefObject, useRef, useState } from "react";
import { useShortcuts } from "@/components/shortcuts/use-shortcuts";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { CameraScanDialog } from "./camera-scan-dialog";

type Props = {
  onScan: (text: string) => { ok: boolean; message: string; close?: boolean };
  // Para que la pantalla devuelva el foco al campo tras tocar un mosaico.
  inputRef?: RefObject<HTMLInputElement | null>;
  label?: string;
  placeholder?: string;
};

export function PosScanner({
  onScan,
  inputRef,
  label = "Escanear serial o código",
  placeholder = "Escanea el serial o el código",
}: Props) {
  const ownRef = useRef<HTMLInputElement>(null);
  const ref = inputRef ?? ownRef;
  useShortcuts({ "inv.scan": () => ref.current?.focus() });
  const [value, setValue] = useState("");
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  return (
    <form
      className="grid gap-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        setFeedback(onScan(value));
        setValue("");
        ref.current?.focus();
      }}
    >
      <div className="flex gap-2">
        <div className="relative flex-1">
          <ScanLine
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            ref={ref}
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={placeholder}
            aria-label={label}
            className="h-14 pl-12 font-mono text-lg"
          />
        </div>
        <CameraScanDialog
          onScan={(text) => {
            const result = onScan(text);
            setFeedback(result);
            return result;
          }}
        />
      </div>
      <p
        aria-live="polite"
        className={cn(
          "min-h-5 text-sm",
          feedback?.ok === false ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {feedback?.message}
      </p>
    </form>
  );
}
