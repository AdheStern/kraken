// src/server/push/device-label.test.ts
// Etiqueta del dispositivo suscrito al push.
import { describe, expect, it } from "vitest";
import { toDeviceLabel } from "./device-label";

describe("toDeviceLabel", () => {
  it("reconoce navegador y sistema", () => {
    expect(
      toDeviceLabel(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 Edg/140.0",
      ),
    ).toBe("Edge en Windows");
    expect(
      toDeviceLabel(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      ),
    ).toBe("Safari en iPhone");
    expect(
      toDeviceLabel(
        "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36",
      ),
    ).toBe("Chrome en Android");
  });

  it("sin user agent no inventa nada", () => {
    expect(toDeviceLabel(null)).toBeNull();
    expect(toDeviceLabel("curl/8.0")).toBeNull();
  });
});
