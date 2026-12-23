// src/lib/decimal-point-input.ts
// Campo de react-hook-form para un número sin miles (como el TC): la coma que se escribe o pega para separar los
// decimales se cambia por punto en el mismo campo, sin mover el cursor.
import type { UseFormRegisterReturn } from "react-hook-form";

export function withDecimalPoint<T extends string>(
  registration: UseFormRegisterReturn<T>,
): UseFormRegisterReturn<T> {
  return {
    ...registration,
    onChange: (event) => {
      const input: HTMLInputElement = event.target;
      if (input.value.includes(",")) {
        const caret = input.selectionStart;
        input.value = toDecimalPoint(input.value);
        if (caret !== null) input.setSelectionRange(caret, caret);
      }
      return registration.onChange(event);
    },
  };
}

export function toDecimalPoint(text: string): string {
  return text.replace(/,/g, ".");
}
