// src/features/tickets/ticket-origin.test.ts
// El origen de un ticket va y vuelve por la URL, y solo se aceptan pantallas conocidas de Kraken.
import { describe, expect, it } from "vitest";
import { parseTicketOrigin, toOriginPath, toTicketHref } from "./ticket-origin";

const ID = "01a251be-1ff7-7685-99a3-f7e6fe039fbd";
const fallback = { kind: "list", id: null, href: "/tickets" };

function roundTrip(from: string) {
  const url = new URL(toTicketHref("t1", from), "https://kraken.test");
  return parseTicketOrigin(url.searchParams.get("volver") ?? undefined);
}

describe("origen de un ticket", () => {
  it("conserva la pestaña, el modo y los filtros", () => {
    const project = toOriginPath(
      `/tickets/proyectos/${ID}`,
      "pestana=tickets&modo=lista&pagina=2",
    );
    expect(roundTrip(project)).toEqual({
      kind: "project",
      id: ID,
      href: project,
    });
    const list = "/tickets?modo=lista&q=caf%C3%A9+%26+red";
    expect(roundTrip(list)).toEqual({ kind: "list", id: null, href: list });
    const incident = `/tickets/incidentes/${ID}`;
    expect(roundTrip(incident)).toEqual({
      kind: "incident",
      id: ID,
      href: incident,
    });
  });

  it("no ensucia la URL si viene del tablero sin filtros", () => {
    expect(toTicketHref("t1", toOriginPath("/tickets", ""))).toBe(
      "/tickets/t1",
    );
    expect(toTicketHref("t1")).toBe("/tickets/t1");
  });

  it.each([
    undefined,
    ["/tickets", "/cv"],
    "https://malo.test/tickets",
    "//malo.test",
    "/tickets//malo.test",
    "/tickets/../admin",
    "/tickets/proyectos/no-es-uuid",
    "javascript:alert(1)",
    "/cv",
  ])("ignora un origen no permitido: %s", (raw) => {
    expect(parseTicketOrigin(raw)).toEqual(fallback);
  });
});
