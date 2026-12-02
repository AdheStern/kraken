// src/components/forms/required-mark.tsx
// Asterisco de campo obligatorio junto a la etiqueta (pedido de los usuarios, 2026-12-02). Se ve el «*» y el lector
// de pantalla dice «obligatorio». Va en el mismo <span> que el texto de la etiqueta: las <Label> son flex o grid y
// separarían el asterisco del texto.

export function RequiredMark() {
  return (
    <>
      <span aria-hidden="true" className="ml-0.5 text-destructive">
        *
      </span>
      <span className="sr-only"> (obligatorio)</span>
    </>
  );
}
