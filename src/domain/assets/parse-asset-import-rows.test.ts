// src/domain/assets/parse-asset-import-rows.test.ts
// Carga inicial de equipos pegada desde Excel (AGENTS.md §2.12): encabezado opcional, filas vacías ignoradas,
// RAM y discos como varias piezas y errores por fila.
import { describe, expect, it } from "vitest";
import { parseAssetImportRows } from "./parse-asset-import-rows";

const HEADER =
  "Tipo de equipo\tCiudad\tMarca\tModelo\tSerial\tNombre del equipo\tSistema operativo\tEn dominio\tProcesador\tRAM (GB)\tDiscos (GB)\tCorreo";

describe("parseAssetImportRows", () => {
  it("salta el encabezado y las filas vacías, y reparte RAM y discos en piezas", () => {
    const text = [
      HEADER,
      "Laptop\tLP\tDell\tLatitude 5440\t5CG1\tLP-ANA\tWindows 11\tSí\ti5-1135G7\t8+8\t512 GB\tAna@DIMA.com.bo",
      "\t\t\t",
      "Monitor\tSanta Cruz\tLG\t24MK\t\t\t\t\t\t\t\t",
    ].join("\n");
    const { rows, issues } = parseAssetImportRows(text);
    expect(issues).toEqual([]);
    expect(rows[0]).toMatchObject({
      row: 2,
      category: "Laptop",
      city: "LP",
      isDomainJoined: true,
      cpu: "i5-1135G7",
      ramGb: [8, 8],
      diskGb: [512],
      custodianEmail: "ana@dima.com.bo",
    });
    expect(rows[1]).toMatchObject({
      row: 4,
      category: "Monitor",
      ramGb: [],
      isDomainJoined: null,
    });
  });

  it("explica cada problema con el número de fila", () => {
    const { rows, issues } = parseAssetImportRows(
      "Laptop\t\tDell\t\t\t\t\tquizás\t\tocho\t\tana-arroba",
    );
    expect(rows).toEqual([]);
    expect(issues).toHaveLength(1);
    expect(issues[0].row).toBe(1);
    expect(issues[0].message).toContain("Falta la ciudad.");
    expect(issues[0].message).toContain("debe ser sí o no");
    expect(issues[0].message).toContain("GB enteros");
    expect(issues[0].message).toContain("no es un correo");
  });
});
