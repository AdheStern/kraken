// src/domain/assets/compare-reported-hardware.test.ts
// RAM y almacenamiento de Intune contra las piezas registradas, y nombre de Windows (AGENTS.md §2.12).
import { describe, expect, it } from "vitest";
import { compareReportedHardware } from "./compare-reported-hardware";
import { toOsName } from "./device-sync/to-os-name";

const ram = (gb: number) => ({ typeCode: "RAM", model: null, capacityGb: gb });
const disk = (gb: number) => ({
  typeCode: "DISCO",
  model: null,
  capacityGb: gb,
});

describe("compareReportedHardware", () => {
  it("16 GB reportados como 15,7 coinciden con dos módulos de 8", () => {
    const result = compareReportedHardware(
      { memoryMb: 16_077, storageGb: null },
      [ram(8), ram(8)],
    );
    expect(result.memory).toEqual({
      reportedGb: 16,
      registeredGb: 16,
      status: "COINCIDE",
    });
    expect(result.storage).toBeNull();
  });

  it("16 GB reportados con 8 registrados delatan un cambio sin registrar", () => {
    const result = compareReportedHardware(
      { memoryMb: 16_384, storageGb: null },
      [ram(8)],
    );
    expect(result.memory?.status).toBe("NO_COINCIDE");
  });

  it("sin piezas registradas no acusa diferencia", () => {
    const result = compareReportedHardware(
      { memoryMb: 8_192, storageGb: 512 },
      [],
    );
    expect(result.memory?.status).toBe("SIN_PIEZAS");
    expect(result.storage?.status).toBe("SIN_PIEZAS");
  });

  it("el almacenamiento formateado o solo del disco del sistema coincide", () => {
    const one = compareReportedHardware({ memoryMb: null, storageGb: 254 }, [
      disk(256),
    ]);
    const two = compareReportedHardware({ memoryMb: null, storageGb: 510 }, [
      disk(512),
      disk(1024),
    ]);
    expect(one.storage?.status).toBe("COINCIDE");
    expect(two.storage?.status).toBe("COINCIDE");
  });

  it("un disco más grande o más chico que el registrado no coincide", () => {
    const bigger = compareReportedHardware({ memoryMb: null, storageGb: 510 }, [
      disk(256),
    ]);
    const smaller = compareReportedHardware(
      { memoryMb: null, storageGb: 120 },
      [disk(256)],
    );
    expect(bigger.storage?.status).toBe("NO_COINCIDE");
    expect(smaller.storage?.status).toBe("NO_COINCIDE");
  });
});

describe("toOsName", () => {
  it("la compilación 22000 o mayor es Windows 11", () => {
    expect(toOsName("Windows", "10.0.26300.9974")).toBe("Windows 11");
    expect(toOsName("Windows", "10.0.22000.1")).toBe("Windows 11");
  });

  it("una compilación menor es Windows 10", () => {
    expect(toOsName("Windows", "10.0.19045.5737")).toBe("Windows 10");
    expect(toOsName("Windows 10", "10.0.26100.1")).toBe("Windows 11");
  });

  it("otros sistemas o sin versión quedan como vienen", () => {
    expect(toOsName("macOS", "15.1")).toBe("macOS");
    expect(toOsName("Windows", null)).toBe("Windows");
    expect(toOsName(null, "10.0.26300")).toBeNull();
  });
});
