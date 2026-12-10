// src/components/security/idle-sign-out.tsx
// Cierra la sesión tras un tiempo sin actividad, con aviso el último minuto; la actividad se comparte entre las
// pestañas del navegador (AGENTS.md §2.11; R5 del informe de Aranda).
// LIMITACIÓN: protege la pantalla desatendida; la sesión del servidor sigue durando sus 12 h fijas (ADR-05).
"use client";

import { useEffect, useRef, useState } from "react";
import { forgetPushOnThisDevice } from "@/components/pwa/push-device";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { type IdleState, toIdleState } from "@/domain/security/idle-session";
import { authClient } from "@/lib/auth-client";

const KEY = "kraken:ultima-actividad";
const EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
const THROTTLE_MS = 5_000;
const TICK_MS = 1_000;

export function IdleSignOut({ timeoutMinutes }: { timeoutMinutes: number }) {
  const [state, setState] = useState<IdleState>({ kind: "ACTIVA" });
  const leaving = useRef(false);
  useEffect(() => {
    let last = 0;
    const touch = () => {
      const now = Date.now();
      if (now - last < THROTTLE_MS) return;
      last = now;
      localStorage.setItem(KEY, String(now));
    };
    const tick = () => {
      const stored = Number(localStorage.getItem(KEY)) || Date.now();
      const next = toIdleState(stored, Date.now(), timeoutMinutes);
      setState(next);
      if (next.kind === "VENCIDA" && !leaving.current) {
        leaving.current = true;
        void signOutForIdle();
      }
    };
    localStorage.setItem(KEY, String(Date.now()));
    for (const event of EVENTS)
      window.addEventListener(event, touch, { passive: true });
    const timer = window.setInterval(tick, TICK_MS);
    return () => {
      for (const event of EVENTS) window.removeEventListener(event, touch);
      window.clearInterval(timer);
    };
  }, [timeoutMinutes]);
  const stay = () => {
    localStorage.setItem(KEY, String(Date.now()));
    setState({ kind: "ACTIVA" });
  };
  return (
    <Dialog
      open={state.kind === "AVISO"}
      onOpenChange={(open) => !open && stay()}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>¿Sigues ahí?</DialogTitle>
          <DialogDescription>
            Por seguridad, tu sesión se cerrará en{" "}
            <span className="font-semibold tabular-nums">
              {state.kind === "AVISO" ? state.secondsLeft : 0} s
            </span>{" "}
            por inactividad.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={stay}>Seguir conectado</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

async function signOutForIdle() {
  await forgetPushOnThisDevice();
  await authClient.signOut();
  window.location.assign("/login?acceso=cliente&motivo=inactividad");
}
