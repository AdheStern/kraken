// src/server/assets/build-device-script-launcher.ts
// Arma registrar-equipo.cmd: un solo archivo de doble clic que lleva adentro registrar-equipo.ps1, lo escribe en
// %TEMP% y lo ejecuta con -ExecutionPolicy Bypass (AGENTS.md §2.12, decisión 2026-12-05).

// POR QUÉ: con la política sin definir (Restricted) «Ejecutar con PowerShell» no arranca en todos los equipos;
// el mismo script con -ExecutionPolicy Bypass sí. El .cmd no depende de la asociación del .ps1.
// TRAMPA: el marcador se arma en dos partes en la línea de PowerShell para que IndexOf no lo encuentre ahí.
const MARKER = "#KRAKEN-PS1";

const BATCH = [
  "@echo off",
  "setlocal",
  'set "KRAKEN_SELF=%~f0"',
  'set "KRAKEN_PS1=%TEMP%\\registrar-equipo-kraken.ps1"',
  "powershell -NoProfile -ExecutionPolicy Bypass -Command \"$s=[IO.File]::ReadAllText($env:KRAKEN_SELF,[Text.Encoding]::UTF8); $m='#'+'KRAKEN-PS1'; $i=$s.IndexOf($m); if ($i -lt 0) { exit 1 }; [IO.File]::WriteAllText($env:KRAKEN_PS1,$s.Substring($i+$m.Length).TrimStart(),(New-Object Text.UTF8Encoding $true))\"",
  "if errorlevel 1 (",
  "  echo No se pudo preparar el script de registro. Descargalo de nuevo desde Kraken.",
  "  pause",
  "  exit /b 1",
  ")",
  'powershell -NoProfile -ExecutionPolicy Bypass -File "%KRAKEN_PS1%"',
  "if errorlevel 1 pause",
  "exit /b",
];

// REGLA: CRLF y sin BOM; un BOM al inicio rompe la primera línea de cmd. Lo que sigue a exit /b cmd no lo lee.
export function buildDeviceScriptLauncher(ps1Source: string): string {
  const ps1 = ps1Source.replace(/^﻿/, "").replace(/\r?\n/g, "\r\n");
  return `${BATCH.join("\r\n")}\r\n${MARKER}\r\n${ps1}`;
}
