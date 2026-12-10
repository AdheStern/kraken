// src/lib/clamp-to-viewport.ts
// Centro horizontal de un globo flotante corrido lo justo para que no se salga de la ventana.

export function clampToViewport(
  centerX: number,
  width: number,
  viewportWidth: number,
  marginPx: number,
): number {
  const half = width / 2;
  const min = marginPx + half;
  const max = viewportWidth - marginPx - half;
  if (max < min) return viewportWidth / 2;
  return Math.min(Math.max(centerX, min), max);
}
