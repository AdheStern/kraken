// src/server/push/push-payload.test.ts
// El push nunca lleva el texto del aviso y solo abre rutas internas (AGENTS.md §0 regla 12).
import { describe, expect, it } from "vitest";
import { NOTIFICATION_EVENTS } from "@/server/notifications/events";
import { PUSH_EVENTS } from "@/server/notifications/push-events";
import { toPushPayload } from "./push-payload";

describe("toPushPayload", () => {
  it("usa la etiqueta del evento y el enlace interno", () => {
    expect(toPushPayload("TICKET_ASIGNADO", "/tickets/abc")).toEqual({
      title: NOTIFICATION_EVENTS.TICKET_ASIGNADO,
      body: "Ábrelo en Kraken",
      url: "/tickets/abc",
    });
  });

  it("descarta enlaces externos o de protocolo relativo", () => {
    expect(toPushPayload("CV_ENVIADO", "https://otro.example/x").url).toBe("/");
    expect(toPushPayload("CV_ENVIADO", "//otro.example/x").url).toBe("/");
    expect(toPushPayload("CV_ENVIADO", null).url).toBe("/");
  });

  it("un evento desconocido muestra un título genérico", () => {
    expect(toPushPayload("OTRO", "/inicio").title).toBe(
      "Tienes un aviso nuevo",
    );
  });

  it("todos los eventos con push existen en el registro", () => {
    for (const event of PUSH_EVENTS)
      expect(NOTIFICATION_EVENTS[event]).toBeTruthy();
  });
});
