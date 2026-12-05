// src/domain/assets/device-scan/guess-brand-name.ts
// Marca de un equipo o pieza leído por el script de registro y su búsqueda en el catálogo de tecnologías
// (AGENTS.md §2.12). Si no está en el catálogo, la pantalla la marca para elegirla a mano (decisión 2026-12-05).

type BrandSource = "pc" | "cpu" | "ram" | "disk" | "gpu" | "battery";

// POR QUÉ: muchas memorias reportan el fabricante como código JEDEC (banco + id) en vez del nombre.
const JEDEC_RAM: Record<string, string> = {
  "80AD": "SK hynix",
  "80CE": "Samsung",
  "802C": "Micron",
  "859B": "Crucial",
  "0198": "Kingston",
  "8198": "Kingston",
  "04CB": "ADATA",
  "04F1": "G.Skill",
  "029E": "Corsair",
};

// POR QUÉ: Windows suele dejar el fabricante del disco vacío o genérico; el modelo empieza con su marca o su código.
const DISK_PREFIXES: [RegExp, string][] = [
  [/^samsung|^mz[a-z0-9]/i, "Samsung"],
  [/^wdc|^wd[a-z0-9]|^western digital/i, "Western Digital"],
  [/^kingston/i, "Kingston"],
  [/^st\d/i, "Seagate"],
  [/^toshiba/i, "Toshiba"],
  [/^kioxia|^kbg|^kxg/i, "Kioxia"],
  [/^sk ?hynix|^hfm|^hfs|^bc\d{3}/i, "SK hynix"],
  [/^micron|^mtfd/i, "Micron"],
  [/^ct\d|^crucial/i, "Crucial"],
  [/^intel|^ssdpe/i, "Intel"],
  [/^sandisk/i, "SanDisk"],
  [/^lite-?on/i, "Lite-On"],
  [/^adata/i, "ADATA"],
];

const GENERIC_MAKERS =
  /^\(?standard|^generic|^unknown|^undefined|^not available|^n\/?a$/i;

// POR QUÉ: el mismo fabricante aparece con su razón social; se comparan sin sufijos ni puntuación.
const COMPANY_SUFFIXES =
  /\b(inc|corp|corporation|co|ltd|limited|llc|gmbh|technology|technologies|electronics|computer|international|semiconductor)\b/g;
const ALIASES: Record<string, string> = {
  hewlettpackard: "hp",
  hynix: "skhynix",
  asustek: "asus",
  advancedmicrodevices: "amd",
  westerndigital: "wd",
  wdc: "wd",
};

export function guessBrandName(
  source: BrandSource,
  maker: string | null,
  model: string | null,
): string | null {
  const named = maker?.trim();
  if (source === "ram" && named) {
    const code = named
      .replace(/[^0-9a-f]/gi, "")
      .slice(0, 4)
      .toUpperCase();
    if (/^[0-9a-f]{12,}$/i.test(named.replace(/\s/g, "")) || JEDEC_RAM[code])
      return JEDEC_RAM[code] ?? null;
  }
  if (named && !GENERIC_MAKERS.test(named)) return named;
  // TRAMPA: Windows antepone el bus al modelo del disco («NVMe KINGSTON SNV2S500G»).
  const text = (model ?? "").trim().replace(/^(nvme|ata|sata|scsi)\s+/i, "");
  if (source === "disk")
    return DISK_PREFIXES.find(([re]) => re.test(text))?.[1] ?? null;
  if (source === "cpu" || source === "gpu") return chipMaker(text);
  return null;
}

export function findBrandId(
  name: string | null,
  brands: readonly { id: string; label: string }[],
): string | null {
  const key = brandKey(name ?? "");
  if (!key) return null;
  return brands.find((b) => brandKey(b.label) === key)?.id ?? null;
}

function chipMaker(model: string): string | null {
  if (/intel/i.test(model)) return "Intel";
  if (/amd|ryzen|radeon/i.test(model)) return "AMD";
  if (/nvidia|geforce|quadro|rtx/i.test(model)) return "NVIDIA";
  if (/snapdragon|qualcomm/i.test(model)) return "Qualcomm";
  if (/apple/i.test(model)) return "Apple";
  return null;
}

function brandKey(name: string): string {
  const key = name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(COMPANY_SUFFIXES, "")
    .replace(/[^a-z0-9]/g, "");
  return ALIASES[key] ?? key;
}
