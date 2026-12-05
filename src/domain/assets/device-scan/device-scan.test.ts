// src/domain/assets/device-scan/device-scan.test.ts
// Borrador de alta desde la lectura del script de registro y deducción de marcas (AGENTS.md §2.12).
import { describe, expect, it } from "vitest";
import { findBrandId, guessBrandName } from "./guess-brand-name";
import { type DeviceScan, toDeviceDraft } from "./to-device-draft";

const LAPTOP: DeviceScan = {
  pc: {
    mf: "Dell Inc.",
    md: "Latitude 5420",
    sn: " 7XK2LH3 ",
    ch: [10],
    hn: "LPZ-NB-014",
    os: "Microsoft Windows 11 Pro",
    osv: "10.0.26100",
    dom: "dima.local",
    bl: true,
    av: "Microsoft Defender Antivirus",
  },
  cpu: [{ md: "11th Gen Intel(R) Core(TM) i5-1135G7 @ 2.40GHz" }],
  ram: [
    {
      mf: "80AD000080AD",
      pn: "HMA82GS6DJR8N-XN  ",
      sn: "2D5E1A33",
      b: 2 ** 34,
    },
    { mf: "Kingston", pn: "KF432S20IB/8", sn: "00000000", b: 2 ** 33 },
  ],
  dsk: [
    {
      mf: "(Standard disk drives)",
      md: "SAMSUNG MZVLB512HBJQ-000L7",
      sn: "S4EVNX0N123456",
      b: 512_110_190_592,
    },
  ],
  bat: [{ mf: "SMP", md: "DELL 1VX1H0B", sn: "1234" }],
  gpu: [{ md: "Intel(R) Iris(R) Xe Graphics" }],
};

describe("toDeviceDraft", () => {
  it("arma el borrador de una laptop con sus piezas", () => {
    const draft = toDeviceDraft(LAPTOP);
    expect(draft).toMatchObject({
      kind: "LAPTOP",
      brandName: "Dell Inc.",
      model: "Latitude 5420",
      serial: "7XK2LH3",
      itProfile: {
        hostname: "LPZ-NB-014",
        operatingSystem: "Windows 11 Pro",
        isDomainJoined: true,
        isDiskEncrypted: true,
      },
    });
    expect(
      draft.pieces.map((p) => [
        p.typeCode,
        p.brandName,
        p.capacityGb,
        p.serial,
      ]),
    ).toEqual([
      ["CPU", "Intel", null, null],
      ["RAM", "SK hynix", 16, "2D5E1A33"],
      ["RAM", "Kingston", 8, null],
      ["DISCO", "Samsung", 512, "S4EVNX0N123456"],
      ["BATERIA", "SMP", null, "1234"],
    ]);
  });

  it("un equipo sin batería ni chasis portátil es desktop y su GPU dedicada es pieza", () => {
    const draft = toDeviceDraft({
      ...LAPTOP,
      pc: { ...LAPTOP.pc, ch: [3], dom: null, sn: "To be filled by O.E.M." },
      bat: [],
      gpu: [
        { md: "Intel(R) UHD Graphics 770" },
        { md: "NVIDIA GeForce RTX 3060" },
      ],
    });
    expect(draft.kind).toBe("DESKTOP");
    expect(draft.pieces[0].model).toBe("Intel Core i5-1135G7");
    expect(draft.serial).toBeNull();
    expect(draft.itProfile.isDomainJoined).toBe(false);
    expect(draft.pieces.filter((p) => p.typeCode === "GPU")).toEqual([
      expect.objectContaining({
        brandName: "NVIDIA",
        model: "NVIDIA GeForce RTX 3060",
      }),
    ]);
  });
});

describe("guessBrandName y findBrandId", () => {
  const brands = [
    { id: "hp", label: "HP" },
    { id: "wd", label: "Western Digital" },
    { id: "sk", label: "SK hynix" },
    { id: "le", label: "LENOVO" },
  ];

  it("traduce códigos JEDEC y prefijos de discos; un código desconocido no es marca", () => {
    expect(guessBrandName("ram", "802C0000802C", null)).toBe("Micron");
    expect(guessBrandName("ram", "1A2B00001A2B", null)).toBeNull();
    expect(guessBrandName("disk", null, "WDC PC SN530 SDBPNPZ-256G")).toBe(
      "Western Digital",
    );
    expect(guessBrandName("disk", "", "ST1000DM010-2EP102")).toBe("Seagate");
    expect(guessBrandName("disk", null, "NVMe KINGSTON SNV2S500G")).toBe(
      "Kingston",
    );
    expect(
      toDeviceDraft({
        ...LAPTOP,
        cpu: [{ md: "AMD Ryzen 7 5800U with Radeon Graphics" }],
      }).pieces[0].model,
    ).toBe("AMD Ryzen 7 5800U");
    expect(guessBrandName("cpu", null, "AMD Ryzen 7 5800U")).toBe("AMD");
  });

  it("encuentra la marca sin importar razón social, mayúsculas ni alias", () => {
    expect(findBrandId("Hewlett-Packard", brands)).toBe("hp");
    expect(findBrandId("HP Inc.", brands)).toBe("hp");
    expect(findBrandId("WDC", brands)).toBe("wd");
    expect(findBrandId("Hynix Semiconductor", brands)).toBe("sk");
    expect(findBrandId("Lenovo", brands)).toBe("le");
    expect(findBrandId("Dell Inc.", brands)).toBeNull();
    expect(findBrandId(null, brands)).toBeNull();
  });
});
