// src/features/auth/components/use-code-attempt.ts
// Un intento con el código de 6 dígitos: lo escrito, el estado que anima el campo y la vuelta que lo vacía tras un
// código rechazado, para escribir el siguiente desde la primera casilla.
"use client";

import { useEffect, useRef, useState } from "react";
import type { OtpStatus } from "@/components/otp-input/otp-input";

// POR QUÉ: deja ver la sacudida y el borde rojo antes de vaciar las casillas.
const CLEAR_AFTER_ERROR_MS = 650;
// POR QUÉ: deja terminar el trazo verde antes de cambiar de pantalla dentro de la misma página.
const SUCCESS_HOLD_MS = 700;

export function useCodeAttempt() {
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<OtpStatus>("idle");
  const [round, setRound] = useState(0);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return {
    code,
    status,
    /** Llave del campo: al cambiar, vuelve vacío y con el foco en la primera casilla. */
    round,
    change(next: string) {
      window.clearTimeout(timer.current);
      setCode(next);
      setStatus("idle");
    },
    fail() {
      setStatus("error");
      timer.current = window.setTimeout(() => {
        setCode("");
        setStatus("idle");
        setRound((value) => value + 1);
      }, CLEAR_AFTER_ERROR_MS);
    },
    /** Marca el acierto; la promesa se cumple cuando el trazo verde ya se vio. */
    succeed() {
      setStatus("success");
      return new Promise<void>((resolve) => {
        timer.current = window.setTimeout(resolve, SUCCESS_HOLD_MS);
      });
    },
  };
}
