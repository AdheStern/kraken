// src/components/progress-ring.tsx
// Anillo de avance: el nodo hueco del isotipo DIMA (DESIGN.md) con el arco del porcentaje. Lo usan las bolsas de
// horas (consumo) y el cobro de las líneas del CV. Trazo de 5 px en tarjetas y 3.5 px en filas; el % va también en
// texto junto al anillo, nunca solo en el color.
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: { box: 22, stroke: 3.5 },
  lg: { box: 76, stroke: 5 },
} as const;

export type RingTone =
  | "primary"
  | "success"
  | "warning"
  | "destructive"
  | "muted";

const TONE_CLASSES: Record<RingTone, string> = {
  primary: "text-primary",
  success: "text-success",
  warning: "text-warning",
  destructive: "text-destructive",
  muted: "text-muted-foreground/60",
};

type Props = {
  pct: number;
  tone: RingTone;
  label: string;
  size?: keyof typeof SIZES;
  // Pista punteada: lo que ya terminó (una bolsa vencida o cerrada).
  isEnded?: boolean;
  className?: string;
};

export function ProgressRing({
  pct,
  tone,
  label,
  size = "sm",
  isEnded = false,
  className,
}: Props) {
  const { box, stroke } = SIZES[size];
  const radius = (box - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <svg
      width={box}
      height={box}
      viewBox={`0 0 ${box} ${box}`}
      role="img"
      aria-label={label}
      className={cn("shrink-0 -rotate-90", TONE_CLASSES[tone], className)}
    >
      <circle
        cx={box / 2}
        cy={box / 2}
        r={radius}
        fill="none"
        strokeWidth={stroke}
        className="stroke-border"
        strokeDasharray={
          isEnded ? `${stroke * 0.6} ${stroke * 1.2}` : undefined
        }
      />
      {pct > 0 && (
        // POR QUÉ: el único movimiento de la pantalla; el arco viaja del valor anterior al nuevo tras un cambio.
        <circle
          cx={box / 2}
          cy={box / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - pct / 100)}
          style={{ "--kr-ring-c": circumference } as CSSProperties}
          className="kr-ring-draw transition-[stroke-dashoffset] duration-[420ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
        />
      )}
    </svg>
  );
}
