// src/components/otp-input/otp-input.tsx
// Campo del código de 6 dígitos del segundo factor: una casilla por dígito, cursor que se desliza, sacudida al
// fallar y trazo verde al acertar (AGENTS.md ADR-05).
"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import {
  BLINK,
  CARET_SPRING,
  INSTANT,
  SHAKE,
  SHAKE_TRANSITION,
} from "./otp-input-motion";
import { OtpSlot, type OtpStatus } from "./otp-slot";
import { useOtpSlots } from "./use-otp-slots";

export type { OtpStatus };

type Props = {
  id?: string;
  /** Con nombre, el código viaja en el FormData del formulario como un campo oculto. */
  name?: string;
  length?: number;
  status?: OtpStatus;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  onChange?: (code: string) => void;
  onComplete?: (code: string) => void;
};

export function OtpInput({
  id,
  name,
  length = 6,
  status = "idle",
  disabled,
  autoFocus,
  className,
  onChange,
  onComplete,
  ...aria
}: Props) {
  const otp = useOtpSlots(length, { onChange, onComplete });
  const [focused, setFocused] = useState<number | null>(null);
  const [caretX, setCaretX] = useState(0);
  const cells = useRef<(HTMLDivElement | null)[]>([]);
  const still = useReducedMotion() === true;
  const caretVisible = focused !== null && !otp.slots[focused];

  // POR QUÉ: con efecto y no con autoFocus, para que también enfoque al volver a montarse tras un código rechazado.
  // biome-ignore lint/correctness/useExhaustiveDependencies: solo al montarse.
  useEffect(() => {
    if (autoFocus) otp.inputs.current[0]?.focus();
  }, []);

  return (
    <div data-status={status} className={cn("relative inline-flex", className)}>
      {name && <input type="hidden" name={name} value={otp.slots.join("")} />}
      <motion.div
        role="group"
        {...aria}
        onFocus={(event) => {
          const index = otp.inputs.current.indexOf(
            event.target as HTMLInputElement,
          );
          const cell = cells.current[index];
          setFocused(index);
          if (cell) setCaretX(cell.offsetLeft + cell.offsetWidth / 2);
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node))
            setFocused(null);
        }}
        animate={{ x: status === "error" && !still ? SHAKE : 0 }}
        transition={SHAKE_TRANSITION}
        className="relative flex items-center gap-1.5 sm:gap-2"
      >
        {otp.slots.map((_, index) => (
          <OtpSlot
            // biome-ignore lint/suspicious/noArrayIndexKey: la posición es la identidad de la casilla.
            key={index}
            index={index}
            otp={otp}
            status={status}
            still={still}
            id={id}
            disabled={disabled}
            cellRef={(el) => {
              cells.current[index] = el;
            }}
          />
        ))}
        {caretVisible && (
          <motion.span
            aria-hidden
            initial={false}
            animate={{ x: caretX - 1, y: "-50%", opacity: [1, 1, 0, 0] }}
            transition={{ x: still ? INSTANT : CARET_SPRING, opacity: BLINK }}
            className="pointer-events-none absolute top-1/2 left-0 h-5 w-0.5 rounded-full bg-foreground sm:h-6"
          />
        )}
      </motion.div>
    </div>
  );
}
