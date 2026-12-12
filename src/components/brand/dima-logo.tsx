// src/components/brand/dima-logo.tsx
// Logo de DIMA, el mismo del Excel del CV (plantilla PA-PR-03-RE-01), en la cabecera de la app: azul en el tema
// claro y blanco en el oscuro, donde el azul no se lee.
import Image from "next/image";
import { cn } from "@/lib/utils";

export function DimaLogo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center", className)}>
      <Image
        src="/brand/dima-logo.png"
        alt="DIMA"
        width={900}
        height={210}
        className="h-full w-auto dark:hidden"
      />
      <Image
        src="/brand/dima-logo-white.png"
        alt=""
        width={1980}
        height={472}
        className="hidden h-full w-auto dark:block"
      />
    </span>
  );
}
