// src/domain/documentation/rank-related-lessons.test.ts
// Lecciones relacionadas con un ticket: texto normalizado, umbral, bono de cliente y desempate (AGENTS.md §2.10).
import { describe, expect, it } from "vitest";
import {
  type LessonCandidate,
  rankRelatedLessons,
  toWords,
} from "./rank-related-lessons";

const ticket = {
  id: "t1",
  title: "Switch Cisco sin energía en el rack",
  description: "La UPS del data center no sostiene la carga del switch",
  customerId: "c1",
};

const lesson = (
  id: string,
  title: string,
  extra: Partial<LessonCandidate> = {},
): LessonCandidate => ({
  id,
  title,
  ticketId: null,
  customerId: "c2",
  technologyNames: [],
  createdAt: new Date("2026-12-01T12:00:00Z"),
  ...extra,
});

const ids = (rows: LessonCandidate[]) => rows.map((r) => r.id);

describe("toWords", () => {
  it("quita tildes, mayúsculas, palabras vacías y las de menos de 3 letras", () => {
    expect([
      ...toWords("La ENERGÍA del Switch y de la UPS en el rack"),
    ]).toEqual(["energia", "switch", "ups", "rack"]);
  });
});

describe("rankRelatedLessons", () => {
  it("encuentra la coincidencia aunque cambien tildes y mayúsculas", () => {
    const rows = [lesson("a", "ENERGIA del rack principal")];
    expect(ids(rankRelatedLessons(ticket, rows))).toEqual(["a"]);
  });

  it("el título del ticket pesa más que su descripción", () => {
    const rows = [
      lesson("desc", "Carga de la UPS del data center"),
      lesson("tit", "Rack del switch"),
    ];
    expect(ids(rankRelatedLessons(ticket, rows))).toEqual(["tit", "desc"]);
  });

  it("una sola palabra de la descripción no alcanza; con el mismo cliente sí", () => {
    expect(rankRelatedLessons(ticket, [lesson("a", "Carga")])).toEqual([]);
    const same = lesson("b", "Carga", { customerId: "c1" });
    expect(ids(rankRelatedLessons(ticket, [same]))).toEqual(["b"]);
  });

  it("el mismo cliente sin texto en común no la muestra", () => {
    const rows = [lesson("a", "Migración de correo", { customerId: "c1" })];
    expect(rankRelatedLessons(ticket, rows)).toEqual([]);
  });

  it("suma las tecnologías del proyecto que el ticket nombra", () => {
    const rows = [
      lesson("a", "Cambio de licencias", {
        customerId: "c1",
        technologyNames: ["CISCO", "Huawei"],
      }),
      lesson("b", "Cambio de licencias", { technologyNames: ["Huawei"] }),
    ];
    expect(ids(rankRelatedLessons(ticket, rows))).toEqual(["a"]);
  });

  it("excluye las lecciones escritas desde el mismo ticket", () => {
    const rows = [lesson("a", "Rack", { ticketId: "t1" }), lesson("b", "Rack")];
    expect(ids(rankRelatedLessons(ticket, rows))).toEqual(["b"]);
  });

  it("desempata por la más reciente y luego por id, y respeta el límite", () => {
    const at = (d: string) => ({
      createdAt: new Date(`2026-12-0${d}T12:00:00Z`),
    });
    const rows = [
      lesson("b", "Rack", at("1")),
      lesson("a", "Rack", at("1")),
      lesson("c", "Rack", at("3")),
    ];
    expect(ids(rankRelatedLessons(ticket, rows))).toEqual(["c", "a", "b"]);
    expect(ids(rankRelatedLessons(ticket, rows, 2))).toEqual(["c", "a"]);
  });
});
