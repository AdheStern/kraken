// tests/e2e/pwa.spec.ts
// PWA instalable (decisión 2026-12-07): manifiesto, service worker y página sin conexión llegan sin sesión, y sin
// red una navegación muestra «Sin conexión» en vez del error del navegador. La campana ofrece el push (2026-12-09).
import { expect, test } from "@playwright/test";
import { storageFor } from "./users";

test("el manifiesto, el service worker y la página sin conexión no piden sesión", async ({
  request,
}) => {
  const manifest = await request.get("/manifest.webmanifest", {
    maxRedirects: 0,
  });
  expect(manifest.status()).toBe(200);
  const body = await manifest.json();
  expect(body.short_name).toBe("Kraken");
  expect(body.display).toBe("standalone");
  expect(body.icons.map((icon: { src: string }) => icon.src)).toContain(
    "/icons/icon-maskable-512.png",
  );
  expect(
    (await request.get("/icons/icon-512.png", { maxRedirects: 0 })).status(),
  ).toBe(200);

  const worker = await request.get("/sw.js", { maxRedirects: 0 });
  expect(worker.status()).toBe(200);
  expect(worker.headers()["cache-control"]).toContain("no-store");

  const offline = await request.get("/offline.html", { maxRedirects: 0 });
  expect(offline.status()).toBe(200);
  expect(await offline.text()).toContain("Sin conexión");
});

test.describe("con sesión", () => {
  test.use({ storageState: storageFor("gg") });

  test("registra el service worker y sin red muestra «Sin conexión»", async ({
    page,
    context,
  }) => {
    await page.goto("/inicio");
    const scope = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      return registration.scope;
    });
    expect(new URL(scope).pathname).toBe("/");
    // POR QUÉ: la página que registró el SW aún no está controlada; una recarga la pone bajo su control.
    await page.reload();
    await expect
      .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
      .toBe(true);

    await context.setOffline(true);
    await page.goto("/cv").catch(() => undefined);
    await expect(
      page.getByRole("heading", { name: "Sin conexión" }),
    ).toBeVisible();
    await context.setOffline(false);
  });

  test("la campana ofrece recibir avisos en este dispositivo", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["notifications"]);
    await page.goto("/inicio");
    await page.evaluate(() => navigator.serviceWorker.ready);
    const support = await page.evaluate(async () => {
      try {
        const registration = await navigator.serviceWorker.ready;
        await registration.pushManager.getSubscription();
        return Notification.permission;
      } catch (error) {
        return String(error);
      }
    });
    test.skip(
      !["granted", "denied"].includes(support),
      `sin Web Push en este navegador: ${support}`,
    );
    // POR QUÉ: la página que registró el SW aún no está controlada; al recargar, la campana lee la suscripción.
    await page.reload();
    await page.getByRole("button", { name: /^Avisos/ }).click();
    // TRAMPA: el Chromium sin interfaz de Playwright informa el permiso como bloqueado aunque se conceda; ahí la
    // campana debe explicar cómo permitirlo. Edge y Chrome ofrecen activarlo.
    const offer =
      support === "granted"
        ? page.getByRole("menuitem", {
            name: "Recibir avisos en este dispositivo",
          })
        : page.getByRole("status").filter({
            hasText: "El navegador bloqueó los avisos de Kraken",
          });
    await expect(offer).toBeVisible();
  });
});
