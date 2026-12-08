// src/server/assets/build-device-script-launcher.test.ts
// El .cmd de doble clic lleva el script de registro entero tras el marcador, sin BOM y en CRLF (AGENTS.md §2.12).
import { describe, expect, it } from "vitest";
import { buildDeviceScriptLauncher } from "./build-device-script-launcher";

describe("lanzador registrar-equipo.cmd", () => {
  const cmd = buildDeviceScriptLauncher("﻿# título\nWrite-Host 'hola'\n");

  it("empieza como batch, sin BOM, y corre el script con Bypass", () => {
    expect(cmd.startsWith("@echo off\r\n")).toBe(true);
    expect(cmd).toContain("-ExecutionPolicy Bypass -File");
  });

  it("el script va tras la única aparición del marcador, sin BOM y en CRLF", () => {
    expect(cmd.split("#KRAKEN-PS1")).toHaveLength(2);
    const ps1 = cmd.slice(cmd.indexOf("#KRAKEN-PS1") + 11).trimStart();
    expect(ps1).toBe("# título\r\nWrite-Host 'hola'\r\n");
    expect(cmd.replace(/\r\n/g, "")).not.toContain("\n");
  });
});
