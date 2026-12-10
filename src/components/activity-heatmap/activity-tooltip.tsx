// src/components/activity-heatmap/activity-tooltip.tsx
// Globo del día bajo el puntero, en un portal sobre la página: aparece encima de la celda, sin salirse de la
// ventana, y solo se desvanece si se pidió menos movimiento.
"use client";

import { motion } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { clampToViewport } from "@/lib/clamp-to-viewport";

export type TooltipAnchor = { text: string; centerX: number; top: number };

const VIEWPORT_MARGIN_PX = 6;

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
    const width = box.current?.getBoundingClientRect().width ?? 0;
    setLeft(
      clampToViewport(
        anchor.centerX,
        width,
        window.innerWidth,
        VIEWPORT_MARGIN_PX,
      ),
    );
  }, [anchor]);
  return createPortal(
    <motion.div
      ref={box}
      role="tooltip"
      className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full rounded-md bg-popover px-2 py-1 text-xs whitespace-nowrap text-popover-foreground shadow-lg ring-1 ring-border"
      style={{ left, top: anchor.top - 6 }}
      initial={{ opacity: 0, y: still ? 0 : 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: still ? 0.08 : 0.16, ease: "easeOut" }}
    >
      {anchor.text}
    </motion.div>,
    document.body,
  );
}
