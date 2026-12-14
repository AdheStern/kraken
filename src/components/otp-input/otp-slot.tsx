// src/components/otp-input/otp-slot.tsx
// Una casilla del campo de código: el input real (transparente), el dígito que rueda y el trazo verde del acierto.
"use client";

import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";
import { INSTANT, ROLL, ROLL_SPRING, toRingDraw } from "./otp-input-motion";
import type { OtpSlots } from "./use-otp-slots";

export type OtpStatus = "idle" | "success" | "error";

// TRAMPA: el acierto dibuja su propio anillo en SVG; un ring de CSS encima se vería doble.
const RING: Record<OtpStatus, string> = {
  idle: "focus-visible:ring-2 focus-visible:ring-ring/50",
  success: "",
  error: "ring-2 ring-destructive/70 delay-150",
};

// POR QUÉ: el radio en % sigue al tamaño de la casilla, que cambia con la pantalla, igual que el rx del SVG (12/48).
const SLOT_CLASS =
  "size-10 rounded-[25%] bg-muted text-center text-base font-medium text-transparent caret-transparent outline-none transition-shadow duration-200 selection:bg-transparent disabled:cursor-not-allowed disabled:opacity-50 sm:size-12 sm:text-lg";

type Props = {
  index: number;
  otp: OtpSlots;
  status: OtpStatus;
  still: boolean;
  id?: string;
  disabled?: boolean;
  cellRef: (el: HTMLDivElement | null) => void;
};

export function OtpSlot({
  index,
  otp,
  status,
  still,
  id,
  disabled,
  cellRef,
}: Props) {
  const char = otp.slots[index];
  const length = otp.slots.length;
  return (
    <div ref={cellRef} data-filled={Boolean(char)} className="relative">
      <input
        ref={(el) => {
          otp.inputs.current[index] = el;
        }}
        id={index === 0 ? id : undefined}
        value={char}
        onChange={(event) => otp.onInput(index, event.target.value)}
        onKeyDown={(event) => otp.onKeyDown(index, event)}
        onPaste={(event) => otp.onPaste(index, event)}
        onPointerDown={(event) => otp.onPointerDown(index, event)}
        onFocus={(event) => event.target.select()}
        type="text"
        inputMode="numeric"
        autoComplete={index === 0 ? "one-time-code" : "off"}
        disabled={disabled}
        aria-label={`Dígito ${index + 1} de ${length}`}
        className={cn(SLOT_CLASS, RING[status])}
      />
      <AnimatePresence>
        {status === "success" && (
          <motion.svg
            aria-hidden
            viewBox="0 0 48 48"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="pointer-events-none absolute inset-0 size-full text-success"
          >
            <motion.rect
              x={1}
              y={1}
              width={46}
              height={46}
              rx={11}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
              initial={still ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={still ? INSTANT : toRingDraw(index)}
            />
          </motion.svg>
        )}
      </AnimatePresence>
      <span className="pointer-events-none absolute inset-0 grid place-items-center overflow-hidden">
        <AnimatePresence initial={false} custom={otp.cleared}>
          {char && (
            <motion.span
              key={char}
              custom={otp.cleared}
              variants={ROLL}
              initial={still ? false : "initial"}
              animate={{ y: 0 }}
              exit={still ? { opacity: 0 } : "exit"}
              transition={still ? INSTANT : ROLL_SPRING}
              className="text-base font-semibold text-foreground sm:text-lg"
            >
              {char}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </div>
  );
}
