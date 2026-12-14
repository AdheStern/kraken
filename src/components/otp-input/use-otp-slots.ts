// src/components/otp-input/use-otp-slots.ts
// Estado y teclado del campo de código: escribir, borrar, moverse con las flechas, pegar o recibir el autocompletado.
"use client";

import { useRef, useState } from "react";

const DIGIT = /^[0-9]$/;

type Callbacks = {
  onChange?: (code: string) => void;
  onComplete?: (code: string) => void;
};

const toDigits = (raw: string) => raw.split("").filter((c) => DIGIT.test(c));

export function useOtpSlots(
  length: number,
  { onChange, onComplete }: Callbacks,
) {
  // POR QUÉ: casillas y no un texto, porque unirlas cerraría el hueco que deja un borrado en medio del código.
  const [slots, setSlots] = useState<string[]>(() => Array(length).fill(""));
  const [cleared, setCleared] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  // POR QUÉ: la casilla a la que la persona se movió a propósito; un código completo solo cambia ahí.
  const editingAt = useRef<number | null>(null);

  const commit = (next: string[]) => {
    setSlots(next);
    const code = next.join("");
    onChange?.(code);
    if (next.every(Boolean)) onComplete?.(code);
  };

  const focusAt = (index: number) => {
    const input = inputs.current[Math.min(Math.max(index, 0), length - 1)];
    input?.focus();
    input?.select();
  };

  const setCharAt = (index: number, char: string) => {
    setCleared(!char);
    commit(slots.map((slot, i) => (i === index ? char : slot)));
  };

  const fill = (index: number, chars: string[]) => {
    const room = Math.min(chars.length, length - index);
    const next = [...slots];
    chars.slice(0, room).forEach((char, i) => {
      next[index + i] = char;
    });
    setCleared(false);
    commit(next);
    editingAt.current = null;
    focusAt(index + room);
  };

  const onInput = (index: number, raw: string) => {
    const chars = toDigits(raw);
    if (!chars.length) return;
    // TRAMPA: escribir en una casilla llena agrega al final; solo cuenta el carácter nuevo.
    const typed =
      chars.length === 1
        ? chars[0]
        : chars.length === 2 && chars[0] === slots[index]
          ? chars[1]
          : null;
    // Más de un carácter de golpe: un pegado o el autocompletado del código.
    if (typed === null) return fill(index, chars);
    if (slots.every(Boolean) && editingAt.current !== index) return;
    setCharAt(index, typed);
    editingAt.current = null;
    focusAt(index + 1);
  };

  const onKeyDown = (index: number, event: React.KeyboardEvent) => {
    const actions: Record<string, () => void> = {
      ArrowLeft: () => {
        editingAt.current = Math.max(index - 1, 0);
        focusAt(index - 1);
      },
      ArrowRight: () => {
        editingAt.current = Math.min(index + 1, length - 1);
        focusAt(index + 1);
      },
      Backspace: () => {
        if (slots[index]) return setCharAt(index, "");
        if (index === 0) return;
        setCharAt(index - 1, "");
        focusAt(index - 1);
      },
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };

  const onPaste = (index: number, event: React.ClipboardEvent) => {
    event.preventDefault();
    const pasted = toDigits(event.clipboardData.getData("text"));
    if (pasted.length) fill(index, pasted);
  };

  // POR QUÉ: un clic más allá del primer hueco cae en el hueco, para que el código quede seguido.
  const onPointerDown = (index: number, event: React.PointerEvent) => {
    const firstEmpty = slots.findIndex((slot) => !slot);
    const target = firstEmpty === -1 ? index : Math.min(index, firstEmpty);
    editingAt.current = target;
    if (target === index) return;
    event.preventDefault();
    focusAt(target);
  };

  return { slots, cleared, inputs, onInput, onKeyDown, onPaste, onPointerDown };
}

export type OtpSlots = ReturnType<typeof useOtpSlots>;
