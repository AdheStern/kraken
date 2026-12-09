// src/components/pwa/use-install-prompt.ts
// Estado de la instalación de la PWA: Chromium ofrece su diálogo (`beforeinstallprompt`); iOS y iPadOS solo se
// instalan desde «Compartir → Agregar a inicio», así que ahí se muestran las instrucciones.
"use client";

import { useSyncExternalStore } from "react";

type InstallPromptEvent = Event & { prompt: () => Promise<void> };

export type InstallMode = "prompt" | "ios" | null;

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

// TRAMPA: el navegador dispara el evento una sola vez y puede ser antes de hidratar el botón; se escucha al cargar
// el módulo y se guarda.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify();
  });
}

export function useInstallPrompt() {
  const mode = useSyncExternalStore(subscribe, readMode, () => null);
  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    deferred = null;
    notify();
  }
  return { mode, install };
}

function readMode(): InstallMode {
  if (window.matchMedia("(display-mode: standalone)").matches) return null;
  if (deferred) return "prompt";
  return isIos() ? "ios" : null;
}

// POR QUÉ: el iPad con iPadOS se presenta como Mac; se distingue por la pantalla táctil.
export function isIos() {
  const { userAgent, maxTouchPoints } = navigator;
  return (
    /iPad|iPhone|iPod/.test(userAgent) ||
    (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
  );
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify() {
  for (const listener of listeners) listener();
}
