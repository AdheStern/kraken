// src/components/links/linked-items.tsx
// Lista de elementos enlazados con su alta y su baja: la usan el ticket, el proyecto de tickets y el proyecto de
// documentación para enlazarse entre sí (AGENTS.md §2.10).
"use client";

import { Link2, type LucideIcon, Unlink } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { CatalogCombobox } from "@/components/forms/catalog-combobox";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";

export type LinkedItem = {
  id: string;
  label: string;
  href: string | null;
  note?: string | null;
  canUnlink: boolean;
};

type Props = {
  id: string;
  title: string;
  icon: LucideIcon;
  items: LinkedItem[];
  available: { id: string; label: string }[];
  canLink: boolean;
  empty: ReactNode;
  pickPlaceholder: string;
  onLink: (id: string) => Promise<ActionResult<unknown>>;
  onUnlink: (id: string) => Promise<ActionResult<unknown>>;
};

export function LinkedItems(props: Props) {
  const router = useRouter();
  const [picked, setPicked] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => Promise<ActionResult<unknown>>) => {
    setIsPending(true);
    setError(null);
    const result = await action();
    setIsPending(false);
    if (!result.ok) return setError(result.error.message);
    setPicked(null);
    router.refresh();
  };
  return (
    <section className="grid gap-2" aria-labelledby={props.id}>
      <h3
        id={props.id}
        className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
      >
        {props.title}
      </h3>
      {props.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{props.empty}</p>
      ) : (
        <ul className="kr-solid divide-y divide-border/60 rounded-xl">
          {props.items.map((item) => (
            <Row
              key={item.id}
              item={item}
              icon={props.icon}
              disabled={isPending}
              onUnlink={() => run(() => props.onUnlink(item.id))}
            />
          ))}
        </ul>
      )}
      {props.canLink && props.available.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <CatalogCombobox
            id={`${props.id}-pick`}
            options={props.available}
            value={picked}
            onChange={setPicked}
            placeholder={props.pickPlaceholder}
            className="min-w-64 flex-1"
            inputProps={{ "aria-label": props.pickPlaceholder }}
          />
          <Button
            variant="outline"
            disabled={!picked || isPending}
            onClick={() => picked && run(() => props.onLink(picked))}
          >
            <Link2 aria-hidden="true" />
            Enlazar proyecto
          </Button>
        </div>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
    </section>
  );
}

type RowProps = {
  item: LinkedItem;
  icon: LucideIcon;
  disabled: boolean;
  onUnlink: () => void;
};

function Row({ item, icon: Icon, disabled, onUnlink }: RowProps) {
  return (
    <li className="flex items-center gap-3 px-4 py-2.5 text-sm">
      <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        {item.href ? (
          <Link
            href={item.href}
            className="block truncate font-medium underline-offset-4 hover:underline"
          >
            {item.label}
          </Link>
        ) : (
          <span className="block truncate font-medium">{item.label}</span>
        )}
        {item.note && (
          <span className="text-xs text-muted-foreground">{item.note}</span>
        )}
      </span>
      {item.canUnlink && (
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={`Quitar el enlace con ${item.label}`}
          disabled={disabled}
          onClick={onUnlink}
        >
          <Unlink aria-hidden="true" />
        </Button>
      )}
    </li>
  );
}
