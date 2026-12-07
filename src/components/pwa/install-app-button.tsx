// src/components/pwa/install-app-button.tsx
// «Instalar Kraken» al pie del riel: abre el diálogo de Chromium o, en iOS y iPadOS, explica cómo agregarla al inicio.
// No se muestra si la app ya está instalada o el navegador no puede instalarla.
"use client";

import { Download, Share, SquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useInstallPrompt } from "./use-install-prompt";

const TRIGGER_CLASS = "text-current hover:bg-sidebar-accent hover:text-current";

export function InstallAppButton() {
  const { mode, install } = useInstallPrompt();
  if (mode === null) return null;

  const icon = <Download aria-hidden="true" />;
  if (mode === "prompt") {
    return (
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={install}
        aria-label="Instalar Kraken"
        title="Instalar Kraken"
        className={TRIGGER_CLASS}
      >
        {icon}
      </Button>
    );
  }
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Instalar Kraken"
            className={TRIGGER_CLASS}
          />
        }
      >
        {icon}
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Instalar Kraken</DialogTitle>
          <DialogDescription>
            Así se abre como una app, desde su ícono y sin la barra de Safari.
          </DialogDescription>
        </DialogHeader>
        <ol className="space-y-3 text-sm">
          <li className="flex items-center gap-2">
            <Share className="size-4 shrink-0" aria-hidden="true" />
            1. En Safari, toca Compartir.
          </li>
          <li className="flex items-center gap-2">
            <SquarePlus className="size-4 shrink-0" aria-hidden="true" />
            2. Elige «Agregar a inicio» y luego «Agregar».
          </li>
        </ol>
      </DialogContent>
    </Dialog>
  );
}
