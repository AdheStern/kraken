// src/features/assets/components/intake/intake-done.tsx
// Ingreso registrado: la etiqueta DIMA que le tocó a cada serial, para pegarla en el equipo (AGENTS.md §2.12).
"use client";

import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";

type Props = {
  created: { tag: string; serial: string }[];
  onRestart: () => void;
};

export function IntakeDone({ created, onRestart }: Props) {
  return (
    <section className="kr-surface grid gap-4 rounded-xl p-6">
      <h2 className="text-lg font-semibold">
        {created.length === 1
          ? "1 activo registrado"
          : `${created.length} activos registrados`}
      </h2>
      <p className="text-sm text-muted-foreground">
        Pega a cada equipo su etiqueta. Para entregarlo, abre su ficha.
      </p>
      <ul className="grid gap-1 text-sm sm:grid-cols-2">
        {created.map(({ tag, serial }) => (
          <li key={tag} className="flex min-w-0 gap-3">
            <Link
              href={`/activos?q=${encodeURIComponent(tag)}`}
              className="font-medium tabular-nums underline-offset-4 hover:underline"
            >
              {tag}
            </Link>
            <span className="truncate font-mono text-muted-foreground">
              {serial}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={onRestart}>
          Otro ingreso
        </Button>
        <Link
          href="/activos"
          className={buttonVariants({ variant: "outline" })}
        >
          Ver activos
        </Link>
      </div>
    </section>
  );
}
