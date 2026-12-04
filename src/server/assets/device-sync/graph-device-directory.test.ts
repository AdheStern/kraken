// src/server/assets/device-sync/graph-device-directory.test.ts
// Errores del directorio de equipos por Graph (AGENTS.md §2.12): TI lee qué revisar, el log guarda lo crudo.
import { afterEach, describe, expect, it, vi } from "vitest";
import { DeviceDirectoryError } from "./device-directory";
import { GraphDeviceDirectory } from "./graph-device-directory";

const credentials = { tenantId: "t", clientId: "c", clientSecret: "s" };
afterEach(() => vi.unstubAllGlobals());

function stubGraph(token: () => Response, graph: () => Response) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url.includes("login.microsoftonline.com") ? token() : graph(),
    ),
  );
}
const okToken = () => Response.json({ access_token: "tok", expires_in: 3600 });
const list = () => new GraphDeviceDirectory(credentials).listEntraDevices();

describe("GraphDeviceDirectory · detalle de un equipo", () => {
  it("pide la RAM con $select y el antivirus aparte; sin estado de Defender (404) queda null", async () => {
    stubGraph(okToken, () =>
      Response.json({ physicalMemoryInBytes: 8_589_934_592 }),
    );
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("login.microsoftonline.com")) return okToken();
      if (url.endsWith("/windowsProtectionState"))
        return new Response("ResourceNotFound", { status: 404 });
      return Response.json({ physicalMemoryInBytes: 8_589_934_592 });
    });
    const directory = new GraphDeviceDirectory(credentials);
    await expect(directory.readIntuneDetails("m1")).resolves.toEqual({
      memoryMb: 8_192,
      defender: null,
    });
    const calls = vi.mocked(fetch).mock.calls.map(([url]) => String(url));
    expect(calls).toContain(
      "https://graph.microsoft.com/v1.0/deviceManagement/managedDevices/m1?$select=id,physicalMemoryInBytes",
    );
  });

  it("otro error al leer el antivirus no se oculta", async () => {
    stubGraph(okToken, () => new Response("boom", { status: 500 }));
    await expect(
      new GraphDeviceDirectory(credentials).readIntuneDetails("m1"),
    ).rejects.toBeInstanceOf(DeviceDirectoryError);
  });
});

describe("GraphDeviceDirectory · errores", () => {
  it("un 403 de Graph pide revisar los permisos de aplicación", async () => {
    stubGraph(
      okToken,
      () => new Response("Authorization_RequestDenied", { status: 403 }),
    );
    const error = await list().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DeviceDirectoryError);
    expect(error).toMatchObject({
      status: 403,
      detail: "Authorization_RequestDenied",
    });
    expect((error as Error).message).toContain("Device.Read.All");
  });

  it("un secreto rechazado pide revisar las credenciales", async () => {
    stubGraph(() => new Response("invalid_client", { status: 401 }), okToken);
    await expect(list()).rejects.toThrow(/DEVICES_CLIENT_SECRET/);
  });

  it("sin red, dice que reintente", async () => {
    stubGraph(okToken, () => {
      throw new Error("ECONNRESET");
    });
    await expect(list()).rejects.toThrow(/no respondieron/);
  });
});
