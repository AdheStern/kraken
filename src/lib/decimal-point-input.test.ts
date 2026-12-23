// src/lib/decimal-point-input.test.ts
// La coma decimal se cambia por punto en el campo antes de que react-hook-form lea el valor, sin mover el cursor.
import { describe, expect, it, vi } from "vitest";
import { withDecimalPoint } from "./decimal-point-input";

function fakeInput(value: string, caret: number) {
  return {
    value,
    selectionStart: caret,
    setSelectionRange: vi.fn(),
  };
}

describe("withDecimalPoint", () => {
  it("cambia la coma por punto y deja el cursor donde estaba", async () => {
    const onChange = vi.fn(async (event: { target: { value: string } }) => {
      expect(event.target.value).toBe("6.9");
    });
    const field = withDecimalPoint({
      name: "saleFxRate",
      onChange,
      onBlur: vi.fn(),
      ref: vi.fn(),
    });
    const input = fakeInput("6,9", 3);
    await field.onChange({ target: input, type: "change" });
    expect(input.value).toBe("6.9");
    expect(input.setSelectionRange).toHaveBeenCalledWith(3, 3);
    expect(onChange).toHaveBeenCalledOnce();
  });

  it("no toca un valor sin coma", async () => {
    const field = withDecimalPoint({
      name: "costFxRate",
      onChange: vi.fn(async () => {}),
      onBlur: vi.fn(),
      ref: vi.fn(),
    });
    const input = fakeInput("6.97", 4);
    await field.onChange({ target: input, type: "change" });
    expect(input.value).toBe("6.97");
    expect(input.setSelectionRange).not.toHaveBeenCalled();
  });
});
