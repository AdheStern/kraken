// src/features/auth/components/qr-code.tsx
// Dibuja un código QR como SVG a partir de su matriz (uqr); el texto nunca sale del navegador.
"use client";

import { encode } from "uqr";

type Props = { value: string; label: string };

export function QrCode({ value, label }: Props) {
  const { data, size } = encode(value, { ecc: "M", border: 2 });
  // POR QUÉ: un solo <path> en vez de un rect por módulo mantiene el DOM chico.
  const path = data
    .flatMap((row, y) =>
      row.flatMap((dark, x) => (dark ? [`M${x} ${y}h1v1h-1z`] : [])),
    )
    .join("");
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className="size-48 rounded-md bg-white"
    >
      <path d={path} fill="#000" />
    </svg>
  );
}
