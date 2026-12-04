// src/features/assets/describe-movement.ts
// Texto de cada movimiento del libro en la línea de tiempo de un equipo (AGENTS.md §2.12): qué pasó, con qué
// pieza y desde o hacia dónde, visto desde el equipo que se mira.
import type { AssetCondition } from "@/domain/assets/asset-condition";
import { CONDITION_LABELS } from "./condition-labels";

export type MovementPlace = {
  warehouse: string | null;
  person: string | null;
  assetTag: string | null;
  assetId: string | null;
};

export type MovementFacts = {
  kind: string;
  assetId: string | null;
  piece: string | null;
  from: MovementPlace;
  to: MovementPlace;
  profileBefore: Record<string, unknown> | null;
  profileAfter: Record<string, unknown> | null;
  conditionBefore?: AssetCondition | null;
  conditionAfter?: AssetCondition | null;
  tagBefore?: string | null;
  tagAfter?: string | null;
  // Piezas dadas de alta junto con el equipo, en la misma operación: van en una sola línea.
  registeredPieces?: readonly string[];
};

export type MovementText = { title: string; detail: string | null };

const PROFILE_LABELS: Record<string, string> = {
  hostname: "Nombre del equipo",
  operatingSystem: "Sistema operativo",
  osVersion: "Versión",
  isDomainJoined: "En dominio",
  domain: "Dominio",
  isDiskEncrypted: "Disco cifrado",
  antivirus: "Antivirus",
  notes: "Notas",
};

export function describeMovement(
  m: MovementFacts,
  viewedAssetId: string,
): MovementText {
  if (m.piece) return describePieceMove(m, viewedAssetId);
  switch (m.kind) {
    case "ALTA":
      return { title: "Alta", detail: altaDetail(m) };
    case "ASIGNACION":
      return {
        title: `Asignado a ${placeName(m.to) ?? "una persona"}`,
        detail: null,
      };
    case "DEVOLUCION":
      return {
        title: `Devuelto por ${placeName(m.from) ?? "su custodio"}`,
        detail: placeName(m.to),
      };
    case "TRASPASO_ENVIO":
      return { title: "Enviado en traspaso", detail: placeName(m.from) };
    case "TRASPASO_RECEPCION":
      return { title: "Recibido en traspaso", detail: placeName(m.to) };
    case "CAMBIO_FICHA":
      return {
        title: "Ficha de TI actualizada",
        detail: describeProfileChange(m),
      };
    case "CAMBIO_CONDICION":
      return {
        title: m.conditionAfter
          ? `Condición: ${CONDITION_LABELS[m.conditionAfter].toLowerCase()}`
          : "Cambio de condición",
        detail: m.conditionBefore
          ? `antes: ${CONDITION_LABELS[m.conditionBefore].toLowerCase()}`
          : null,
      };
    case "CAMBIO_ETIQUETA":
      return {
        title: `Etiqueta cambiada a ${m.tagAfter ?? "otra"}`,
        detail: m.tagBefore ? `antes: ${m.tagBefore}` : null,
      };
    case "REPARACION":
      return { title: "Pasó a reparación", detail: placeName(m.to) };
    case "BAJA":
      return { title: "Dado de baja", detail: null };
    default:
      return { title: m.kind, detail: null };
  }
}

function describePieceMove(m: MovementFacts, viewed: string): MovementText {
  const piece = m.piece ?? "Pieza";
  if (m.kind === "ALTA") return { title: `Se registró ${piece}`, detail: null };
  if (m.to.assetId === viewed)
    return { title: `Se instaló ${piece}`, detail: from(m.from) };
  return { title: `Salió ${piece}`, detail: to(m.to) };
}

function describeProfileChange(m: MovementFacts): string | null {
  const before = m.profileBefore ?? {};
  const after = m.profileAfter ?? {};
  const changes = Object.keys(PROFILE_LABELS)
    .filter((key) => key in after && before[key] !== after[key])
    .map(
      (key) =>
        `${PROFILE_LABELS[key]}: ${show(before[key])} → ${show(after[key])}`,
    );
  return changes.length > 0 ? changes.join(" · ") : null;
}

function altaDetail(m: MovementFacts): string | null {
  const pieces = m.registeredPieces ?? [];
  const parts = [
    placeName(m.to),
    pieces.length > 0 ? `con ${pieces.join(", ")}` : null,
  ];
  return parts.filter(Boolean).join(" · ") || null;
}

function placeName(place: MovementPlace): string | null {
  return place.person ?? place.assetTag ?? place.warehouse;
}

function from(place: MovementPlace): string | null {
  const name = placeName(place);
  return name ? `desde ${name}` : null;
}

function to(place: MovementPlace): string | null {
  const name = placeName(place);
  return name ? `hacia ${name}` : null;
}

function show(value: unknown): string {
  if (value === true) return "sí";
  if (value === false) return "no";
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}
