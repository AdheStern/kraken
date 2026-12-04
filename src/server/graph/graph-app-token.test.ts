// src/server/graph/graph-app-token.test.ts
// Token compartido de Graph (ADR-08, ADR-16, §2.12): caché, invalidación y cómo el correo clasifica sus fallos.
import { afterEach, describe, expect, it, vi } from "vitest";
import { GraphMailSender } from "@/server/mail/graph-mail-sender";
import { MailSendError } from "@/server/mail/mail-sender";
import { GraphAppToken, GraphTokenError } from "./graph-app-token";

const credentials = { tenantId: "t", clientId: "c", clientSecret: "s" };
afterEach(() => vi.unstubAllGlobals());

function stubToken(response: () => Response | Promise<Response>) {
  const fetchMock = vi.fn(async () => response());
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("GraphAppToken", () => {
  it("reutiliza el token hasta invalidarlo", async () => {
    const fetchMock = stubToken(() =>
      Response.json({ access_token: "tok", expires_in: 3600 }),
    );
    const token = new GraphAppToken(credentials);
    expect(await token.get()).toBe("tok");
    await token.get();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    token.invalidate();
    await token.get();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("informa el estado, o null si Entra ID no responde", async () => {
    stubToken(() => new Response("bad", { status: 401 }));
    await expect(new GraphAppToken(credentials).get()).rejects.toMatchObject({
      status: 401,
    });
    stubToken(() => Promise.reject(new Error("ECONNRESET")));
    await expect(new GraphAppToken(credentials).get()).rejects.toEqual(
      new GraphTokenError("Entra ID no responde: ECONNRESET", null),
    );
  });
});

describe("GraphMailSender · fallos del token", () => {
  const send = () =>
    new GraphMailSender({ ...credentials, sender: "kraken@dima.local" }).send({
      to: "a@dima.local",
      subject: "s",
      html: "h",
    });

  it("un secreto inválido no se reintenta; Entra caído sí", async () => {
    stubToken(() => new Response("invalid_client", { status: 401 }));
    await expect(send()).rejects.toMatchObject({ isTransient: false });
    stubToken(() => new Response("down", { status: 503 }));
    await expect(send()).rejects.toMatchObject({ isTransient: true });
    stubToken(() => Promise.reject(new Error("timeout")));
    await expect(send()).rejects.toBeInstanceOf(MailSendError);
  });
});
