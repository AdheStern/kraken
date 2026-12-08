// src/features/assets/components/device-scan-panel.tsx
// Entrada del alta desde el script de registro: leer su QR con la cámara o pegar sus datos; avisa si el equipo ya
// está registrado y lo que no se pudo llenar (AGENTS.md §2.12, decisión 2026-12-05).
"use client";

import { ClipboardPaste, Download, QrCode } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CameraScanDialog } from "@/components/scan/camera-scan-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { DeviceScanState } from "../device-scan/use-device-scan";

// POR QUÉ: se descarga sin iniciar sesión (lo deja pasar src/proxy.ts): el equipo que se registra no tiene sesión.
// El .cmd lleva el .ps1 adentro y arranca con doble clic aunque la política de PowerShell no lo permita.
const SCRIPT_PATH = "/scripts/registrar-equipo.cmd";

type Feedback = { ok: boolean; message: string };
type Props = { state: DeviceScanState; onRead: (text: string) => Feedback };

export function DeviceScanPanel({ state, onRead }: Props) {
  return (
    <div className="grid gap-3 rounded-lg border border-dashed p-3">
      <div className="flex flex-wrap items-center gap-2">
        <QrCode className="size-4 text-muted-foreground" aria-hidden="true" />
        <p className="flex-1 text-sm text-muted-foreground">
          Ejecuta el script de registro en el equipo y lee su QR: llena los
          datos, la ficha de TI y las piezas.
        </p>
        <CameraScanDialog
          once
          label="Leer el QR del equipo"
          triggerText="Leer QR"
          triggerClassName="h-9 px-3"
          onScan={onRead}
        />
        <PasteDialog onRead={onRead} />
        <a
          href={SCRIPT_PATH}
          download
          className={cn(buttonVariants({ variant: "ghost" }), "h-9 px-3")}
        >
          <Download aria-hidden="true" />
          Descargar script
        </a>
      </div>
      {state.duplicate && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          El serial {state.duplicate.serial} ya está registrado como{" "}
          {state.duplicate.tag}; no se llenó el alta.{" "}
          <Link
            href={`/activos/${state.duplicate.id}`}
            className="font-medium underline"
          >
            Abrir su ficha
          </Link>
        </p>
      )}
      {state.notes.length > 0 && (
        <ul className="grid gap-1 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          {state.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PasteDialog({ onRead }: Pick<Props, "onRead">) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button type="button" variant="outline" className="h-9 px-3" />}
      >
        <ClipboardPaste aria-hidden="true" />
        Pegar datos
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Pegar los datos del equipo</DialogTitle>
          <DialogDescription>
            En la ventana del script, «Copiar datos» y pégalos aquí.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          aria-label="Datos del equipo"
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-invalid={!!error}
          className="max-h-60 font-mono text-xs"
        />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button
            type="button"
            disabled={!text.trim()}
            onClick={() => {
              const result = onRead(text);
              if (!result.ok) return setError(result.message);
              setError(null);
              setText("");
              setOpen(false);
            }}
          >
            Usar estos datos
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
