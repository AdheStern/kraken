// tests/authz/asset-permissions.test.ts
// Inventario de activos (AGENTS.md §2.9 «Activos», §2.12): una prueba por permiso y por rol.
import { describe, expect, it } from "vitest";
import type { RoleCode } from "@/generated/prisma/enums";
import {
  canDecideAssetDisposal,
  canDecideAssetRequest,
  canEditAssetCosts,
  canOperateAssets,
  canRequestAssets,
  canSeeAllAssets,
  canSeeAssetCosts,
  canSeeOthersAssets,
} from "@/server/authz/asset-permissions";
import type { SessionUser } from "@/server/authz/roles";
import {
  scopeAssetComponentQuery,
  scopeAssetCustodianQuery,
  scopeAssetDisposalQuery,
  scopeAssetHoldingQuery,
  scopeAssetMovementQuery,
  scopeAssetQuery,
  scopeAssetRequestQuery,
  scopeAssetTransferQuery,
} from "@/server/authz/scope-asset-query";

function user(...roles: [RoleCode, string?][]): SessionUser {
  return {
    id: "yo",
    name: "Yo",
    email: "yo@dima.test",
    image: null,
    roles: roles.map(([code, areaId]) => ({ code, areaId: areaId ?? null })),
  };
}

const OWN = { custodian: { userId: "yo" } };

describe("§2.9 Activos: qué activos ve cada rol", () => {
  it.each<RoleCode>([
    "GERENTE_GENERAL",
    "DESARROLLO_NEGOCIOS",
    "TI_ACTIVOS",
    "ADMINISTRACION",
  ])("%s ve todos los activos, piezas, existencias y movimientos", (role) => {
    const u = user([role]);
    expect(canSeeAllAssets(u)).toBe(true);
    expect(scopeAssetQuery(u)).toEqual({});
    expect(scopeAssetComponentQuery(u)).toEqual({});
    expect(scopeAssetHoldingQuery(u)).toEqual({});
    expect(scopeAssetMovementQuery(u)).toEqual({});
  });

  it.each<[RoleCode, string?]>([
    ["COMERCIAL"],
    ["PREVENTA"],
    ["INGENIERO", "net"],
    ["COORDINADOR_SOPORTE", "net"],
    ["ALMACEN"],
    ["ADMIN_SISTEMA"],
  ])("%s ve solo sus activos", (...role) => {
    const u = user(role);
    expect(canSeeAllAssets(u)).toBe(false);
    expect(scopeAssetQuery(u)).toEqual(OWN);
    expect(scopeAssetHoldingQuery(u)).toEqual(OWN);
    expect(scopeAssetComponentQuery(u)).toEqual({ asset: OWN });
  });

  it("el gerente de área ve lo suyo y lo de las personas de sus áreas", () => {
    expect(scopeAssetQuery(user(["GERENTE_AREA", "net"]))).toEqual({
      custodian: {
        OR: [
          { userId: "yo" },
          { roles: { some: { areaId: { in: ["net"] } } } },
        ],
      },
    });
  });

  it("«Mis activos» aparece para quien ve activos de otros", () => {
    expect(canSeeOthersAssets(user(["TI_ACTIVOS"]))).toBe(true);
    expect(canSeeOthersAssets(user(["ADMINISTRACION"]))).toBe(true);
    expect(canSeeOthersAssets(user(["GERENTE_AREA", "net"]))).toBe(true);
    expect(canSeeOthersAssets(user(["INGENIERO", "net"]))).toBe(false);
    expect(canSeeOthersAssets(user(["COMERCIAL"]))).toBe(false);
  });

  it("la cuenta de un cliente y un usuario sin rol no ven activos", () => {
    const none = { custodian: { userId: { in: [] } } };
    expect(scopeAssetQuery(user(["CLIENTE"]))).toEqual(none);
    expect(scopeAssetQuery(user())).toEqual(none);
    expect(scopeAssetCustodianQuery(user())).toEqual({ userId: { in: [] } });
  });

  it("los movimientos visibles son los de sus equipos y personas", () => {
    expect(scopeAssetMovementQuery(user(["INGENIERO"]))).toEqual({
      OR: [
        { asset: OWN },
        { fromAsset: OWN },
        { toAsset: OWN },
        { fromCustodian: { userId: "yo" } },
        { toCustodian: { userId: "yo" } },
      ],
    });
  });
});

describe("§2.9 Activos: costos, operación y solicitudes", () => {
  it.each<[RoleCode, boolean]>([
    ["GERENTE_GENERAL", true],
    ["DESARROLLO_NEGOCIOS", true],
    ["ADMINISTRACION", true],
    ["TI_ACTIVOS", false],
    ["GERENTE_AREA", false],
    ["INGENIERO", false],
  ])("%s ve costos de compra: %s", (role, expected) => {
    expect(canSeeAssetCosts(user([role, "net"]))).toBe(expected);
  });

  it.each<[RoleCode, boolean]>([
    ["TI_ACTIVOS", true],
    ["GERENTE_GENERAL", false],
    ["ADMINISTRACION", false],
    ["ALMACEN", false],
  ])("%s opera activos: %s", (role, expected) => {
    expect(canOperateAssets(user([role]))).toBe(expected);
  });

  it("pide activos todo el personal con rol; no el cliente ni quien no tiene rol", () => {
    expect(canRequestAssets(user(["INGENIERO"]))).toBe(true);
    expect(canRequestAssets(user(["CLIENTE"]))).toBe(false);
    expect(canRequestAssets(user())).toBe(false);
  });
});

describe("§2.12 Activos: quién decide", () => {
  const request = { beneficiaryId: "ana", beneficiaryAreaIds: ["net"] };

  it("decide el gerente de un área del beneficiario o el GG", () => {
    expect(canDecideAssetRequest(user(["GERENTE_AREA", "net"]), request)).toBe(
      true,
    );
    expect(canDecideAssetRequest(user(["GERENTE_AREA", "tel"]), request)).toBe(
      false,
    );
    expect(canDecideAssetRequest(user(["GERENTE_GENERAL"]), request)).toBe(
      true,
    );
    expect(canDecideAssetRequest(user(["TI_ACTIVOS"]), request)).toBe(false);
    expect(canDecideAssetRequest(user(["DESARROLLO_NEGOCIOS"]), request)).toBe(
      false,
    );
  });

  it("nadie decide su propia solicitud", () => {
    const own = { beneficiaryId: "yo", beneficiaryAreaIds: ["net"] };
    expect(canDecideAssetRequest(user(["GERENTE_AREA", "net"]), own)).toBe(
      false,
    );
    expect(canDecideAssetRequest(user(["GERENTE_GENERAL"]), own)).toBe(false);
  });

  it("la baja la aprueba Administración, nunca quien la pidió", () => {
    expect(
      canDecideAssetDisposal(user(["ADMINISTRACION"]), { requestedById: "ti" }),
    ).toBe(true);
    expect(
      canDecideAssetDisposal(user(["ADMINISTRACION"]), { requestedById: "yo" }),
    ).toBe(false);
    expect(
      canDecideAssetDisposal(user(["TI_ACTIVOS"]), { requestedById: "ti" }),
    ).toBe(false);
    expect(
      canDecideAssetDisposal(user(["GERENTE_GENERAL"]), {
        requestedById: "ti",
      }),
    ).toBe(false);
  });
});

describe("§2.12 Activos: qué solicitudes ve cada rol", () => {
  it("TI, Administración y gerencia ven todas", () => {
    expect(scopeAssetRequestQuery(user(["TI_ACTIVOS"]))).toEqual({});
  });

  it("el ingeniero ve las que pidió o son para él; el gerente, además las de su área", () => {
    expect(scopeAssetRequestQuery(user(["INGENIERO"]))).toEqual({
      OR: [{ requesterId: "yo" }, { beneficiary: { userId: "yo" } }],
    });
    expect(scopeAssetRequestQuery(user(["GERENTE_AREA", "net"]))).toEqual({
      OR: [
        { requesterId: "yo" },
        {
          beneficiary: {
            OR: [
              { userId: "yo" },
              { roles: { some: { areaId: { in: ["net"] } } } },
            ],
          },
        },
      ],
    });
  });
});

describe("§2.12 Activos: traspasos y bajas", () => {
  it("los ven quienes ven todos los activos; el resto, nada", () => {
    expect(scopeAssetTransferQuery(user(["TI_ACTIVOS"]))).toEqual({});
    expect(scopeAssetDisposalQuery(user(["ADMINISTRACION"]))).toEqual({});
    expect(scopeAssetTransferQuery(user(["INGENIERO"]))).toEqual({
      id: { in: [] },
    });
    expect(scopeAssetDisposalQuery(user(["GERENTE_AREA", "net"]))).toEqual({
      id: { in: [] },
    });
  });
});

describe("§2.12 Activos: quién registra el costo de compra", () => {
  it.each<[RoleCode, boolean]>([
    ["ADMINISTRACION", true],
    ["GERENTE_GENERAL", true],
    ["DESARROLLO_NEGOCIOS", false],
    ["TI_ACTIVOS", false],
    ["GERENTE_AREA", false],
  ])("%s: %s", (role, expected) => {
    expect(canEditAssetCosts(user([role, "net"]))).toBe(expected);
  });
});
