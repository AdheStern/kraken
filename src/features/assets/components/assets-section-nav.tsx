// src/features/assets/components/assets-section-nav.tsx
// Secciones del inventario de activos bajo el título de cada pantalla; cada quien ve las que le tocan
// (AGENTS.md §2.12): todos, equipos, accesorios y solicitudes; quien ve activos de otros, «Mis activos»; quien ve todo, traspasos y bajas; TI, la mesa de taller,
// el catálogo y los dispositivos de Intune y Entra sin enlazar.
import Link from "next/link";
import { cn } from "@/lib/utils";

export type AssetsSection =
  | "equipos"
  | "mios"
  | "accesorios"
  | "solicitudes"
  | "traspasos"
  | "bajas"
  | "taller"
  | "catalogo"
  | "sin-enlazar";

const SECTIONS: {
  key: AssetsSection;
  href: string;
  label: string;
  scope: "all" | "others" | "viewer" | "operator";
}[] = [
  { key: "equipos", href: "/activos", label: "Equipos", scope: "all" },
  {
    key: "mios",
    href: "/activos/mios",
    label: "Mis activos",
    scope: "others",
  },
  {
    key: "accesorios",
    href: "/activos/accesorios",
    label: "Accesorios",
    scope: "all",
  },
  {
    key: "solicitudes",
    href: "/activos/solicitudes",
    label: "Solicitudes",
    scope: "all",
  },
  {
    key: "traspasos",
    href: "/activos/traspasos",
    label: "Traspasos",
    scope: "viewer",
  },
  { key: "bajas", href: "/activos/bajas", label: "Bajas", scope: "viewer" },
  {
    key: "taller",
    href: "/activos/taller",
    label: "Mesa de taller",
    scope: "operator",
  },
  {
    key: "catalogo",
    href: "/activos/catalogo",
    label: "Catálogo",
    scope: "operator",
  },
  {
    key: "sin-enlazar",
    href: "/activos/sin-enlazar",
    label: "Sin enlazar",
    scope: "operator",
  },
];

type Props = {
  active: AssetsSection;
  seesAll: boolean;
  canOperate: boolean;
  // Ve activos de otras personas sin ver todos (gerente de área); quien ve todos ya cuenta.
  seesOthers?: boolean;
};

export function AssetsSectionNav({
  active,
  seesAll,
  canOperate,
  seesOthers,
}: Props) {
  const visible = SECTIONS.filter(
    (s) =>
      s.scope === "all" ||
      (s.scope === "others" && (seesAll || seesOthers)) ||
      (s.scope === "viewer" && seesAll) ||
      (s.scope === "operator" && canOperate),
  );
  return (
    <nav
      aria-label="Secciones de activos"
      className="flex flex-wrap gap-1 border-b border-border/60"
    >
      {visible.map((s) => (
        <Link
          key={s.key}
          href={s.href}
          aria-current={s.key === active ? "page" : undefined}
          className={cn(
            "-mb-px border-b-2 px-3 py-2 text-sm transition-colors",
            s.key === active
              ? "border-primary font-medium text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {s.label}
        </Link>
      ))}
    </nav>
  );
}
