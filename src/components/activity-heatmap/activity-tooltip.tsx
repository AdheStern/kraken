// src/components/activity-heatmap/activity-tooltip.tsx
// Globo del día bajo el puntero, en un portal sobre la página: aparece encima de la celda, sin salirse de la
// ventana. Se monta una vez y sigue al puntero de celda en celda; solo entra y sale al tocar o dejar la cuadrícula.
"use client";

import { motion } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { clampToViewport } from "@/lib/clamp-to-viewport";
import { INSTANT, TOOLTIP_FADE } from "./activity-motion";

export type TooltipAnchor = { text: string; centerX: number; top: number };

const VIEWPORT_MARGIN_PX = 8;

export function ActivityTooltip({
  anchor,
  still,
}: {
  anchor: TooltipAnchor;
  still: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(anchor.centerX);
  useLayoutEffect(() => {
    const width = box.current?.offsetWidth ?? 0;
    setLeft(
      clampToViewport(
        anchor.centerX,
        width,
        window.innerWidth,
        VIEWPORT_MARGIN_PX,
      ),
    );
  }, [anchor]);
  // TRAMPA: la posición va en un contenedor sin motion; si el translate viviera en el motion.div, la escala de
  // entrada lo pisaría y el globo saltaría.
  return createPortal(
    <div
      className="pointer-events-none fixed z-50"
      style={{
        left,
        top: anchor.top,
        transform: "translate(-50%, calc(-100% - 8px))",
      }}
    >
      <motion.div
        ref={box}
        role="tooltip"
        className="rounded-md bg-popover px-2 py-1 text-xs whitespace-nowrap text-popover-foreground shadow-lg ring-1 ring-border"
        initial={still ? false : { opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={still ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
        transition={still ? INSTANT : TOOLTIP_FADE}
      >
        {anchor.text}
      </motion.div>
    </div>,
    document.body,
  );
}
