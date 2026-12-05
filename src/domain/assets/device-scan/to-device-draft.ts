// src/domain/assets/device-scan/to-device-draft.ts
// Interpreta lo que el script de registro leyó de un equipo (QR o texto pegado) como un borrador de alta: tipo de
// equipo, datos, ficha de TI y piezas (AGENTS.md §2.12). El script manda lecturas crudas; aquí se deciden
// capacidades, marcas y qué es relleno, para corregirlo sin redistribuir el script.
import { normalizeSerial } from "../device-sync/match-devices";
import { guessBrandName } from "./guess-brand-name";

export type ScannedText = string | null;

export type DeviceScan = {
  pc: {
    mf: ScannedText;
    md: ScannedText;
    sn: ScannedText;
    ch: number[];
    hn: ScannedText;
    os: ScannedText;
    osv: ScannedText;
    dom: ScannedText;
    bl: boolean | null;
    av: ScannedText;
  };
  cpu: { md: ScannedText }[];
  ram: {
    mf: ScannedText;
    pn: ScannedText;
    sn: ScannedText;
    b: number | null;
  }[];
  dsk: {
    mf: ScannedText;
    md: ScannedText;
    sn: ScannedText;
    b: number | null;
  }[];
  bat: { mf: ScannedText; md: ScannedText; sn: ScannedText }[];
  gpu: { md: ScannedText }[];
};

export type DevicePieceCode = "CPU" | "RAM" | "DISCO" | "BATERIA" | "GPU";

export type DevicePieceDraft = {
  typeCode: DevicePieceCode;
  brandName: string | null;
  model: string | null;
  capacityGb: number | null;
  serial: string | null;
};

export type DeviceDraft = {
  kind: "LAPTOP" | "DESKTOP";
  brandName: string | null;
  model: string | null;
  serial: string | null;
  itProfile: {
    hostname: string | null;
    operatingSystem: string | null;
    osVersion: string | null;
    isDomainJoined: boolean;
    domain: string | null;
    isDiskEncrypted: boolean | null;
    antivirus: string | null;
  };
  pieces: DevicePieceDraft[];
};

// POR QUÉ: tipos de chasis SMBIOS portátiles (notebook, laptop, sub-notebook, tablet, convertible, desmontable…).
const PORTABLE_CHASSIS = new Set([8, 9, 10, 11, 12, 14, 18, 21, 30, 31, 32]);
// POR QUÉ: la GPU integrada no es una pieza que se cambie; solo cuentan las tarjetas dedicadas.
const DEDICATED_GPU =
  /nvidia|geforce|quadro|rtx|radeon (rx|pro)|intel\(r\) arc/i;
const GIB = 2 ** 30;
const GB = 1e9;

export function toDeviceDraft(scan: DeviceScan): DeviceDraft {
  const { pc } = scan;
  const kind =
    scan.bat.length > 0 || pc.ch.some((c) => PORTABLE_CHASSIS.has(c))
      ? "LAPTOP"
      : "DESKTOP";
  return {
    kind,
    brandName: cut(guessBrandName("pc", pc.mf, pc.md), 80),
    model: cut(pc.md, 80),
    serial: toSerial(pc.sn),
    itProfile: {
      hostname: cut(pc.hn, 63),
      operatingSystem: cut(pc.os?.replace(/^Microsoft\s+/i, "") ?? null, 60),
      osVersion: cut(pc.osv, 40),
      isDomainJoined: Boolean(pc.dom?.trim()),
      domain: cut(pc.dom, 120),
      isDiskEncrypted: pc.bl,
      antivirus: cut(pc.av, 60),
    },
    pieces: [
      ...scan.cpu.map((c) =>
        piece("CPU", "cpu", null, toCpuModel(c.md), null, null),
      ),
      ...scan.ram.map((r) =>
        piece("RAM", "ram", r.mf, r.pn, toGb(r.b, GIB), r.sn),
      ),
      ...scan.dsk.map((d) =>
        piece("DISCO", "disk", d.mf, d.md, toGb(d.b, GB), d.sn),
      ),
      ...scan.gpu
        .filter((g) => g.md && DEDICATED_GPU.test(g.md))
        .map((g) => piece("GPU", "gpu", null, g.md, null, null)),
      ...scan.bat.map((b) =>
        piece("BATERIA", "battery", b.mf, b.md, null, b.sn),
      ),
    ],
  };
}

function piece(
  typeCode: DevicePieceCode,
  source: Parameters<typeof guessBrandName>[0],
  maker: ScannedText,
  model: ScannedText,
  capacityGb: number | null,
  serial: ScannedText,
): DevicePieceDraft {
  return {
    typeCode,
    brandName: cut(guessBrandName(source, maker, model), 80),
    model: cut(model?.replace(/\s+/g, " ") ?? null, 80),
    capacityGb,
    serial: toSerial(serial),
  };
}

// POR QUÉ: la configuración del equipo muestra el modelo («Intel Core i7-1165G7»), sin marcas registradas,
// generación ni frecuencia.
function toCpuModel(name: ScannedText): string | null {
  if (!name) return null;
  return name
    .replace(/\((R|TM|C)\)/gi, "")
    .replace(/^\d+(st|nd|rd|th) Gen\s+/i, "")
    .replace(/\bCPU\b|@.*$|\s+with .*$/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

// REGLA: la RAM se mide en GiB (16 GB = 2^34 bytes) y el disco en GB decimales, como los rotula el fabricante.
function toGb(bytes: number | null, unit: number): number | null {
  if (!bytes || bytes <= 0) return null;
  const gb = Math.round(bytes / unit);
  return gb > 0 ? gb : null;
}

// TRAMPA: además del relleno del BIOS, muchos módulos y baterías reportan solo ceros o solo F.
function toSerial(value: ScannedText): string | null {
  const clean = normalizeSerial(value);
  if (!clean || /^(0+|F+)$/i.test(clean)) return null;
  return cut(value, 80);
}

function cut(value: ScannedText, max: number): string | null {
  const text = value?.trim();
  return text ? text.slice(0, max) : null;
}
