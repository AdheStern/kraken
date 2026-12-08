// src/components/app-shell/sidebar-user.tsx
// Usuario de la sesión al pie del riel: foto de Microsoft (o iniciales), nombre, correo, instalar la app, cambiar la
// contraseña (solo la cuenta de un cliente, §2.11), «Mi seguridad» (cuentas con contraseña, ADR-05) y la salida.
// Va dentro de un <Suspense>.
import { KeyRound, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { InstallAppButton } from "@/components/pwa/install-app-button";
import { buttonVariants } from "@/components/ui/button";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { managesOwnSecondFactor, requireUser } from "@/server/session";
import { PersonAvatar } from "./person-avatar";

export async function SidebarUser() {
  const user = await requireUser();
  const managesSecondFactor = await managesOwnSecondFactor();
  return (
    <div className="flex items-center gap-2.5 rounded-lg p-1.5 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0">
      <PersonAvatar
        name={user.name}
        image={user.image}
        className="ring-sidebar-border bg-sidebar-accent text-sidebar-foreground"
      />
      <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
        <p className="truncate text-sm font-medium">{user.name}</p>
        <p className="truncate text-xs text-sidebar-foreground/70">
          {user.email}
        </p>
      </div>
      <div className="flex items-center group-data-[collapsible=icon]:hidden">
        <InstallAppButton />
        {user.customer && (
          <IconLink href="/cuenta/contrasena" label="Cambiar contraseña">
            <KeyRound aria-hidden="true" />
          </IconLink>
        )}
        {managesSecondFactor && (
          <IconLink href="/cuenta/seguridad" label="Mi seguridad">
            <ShieldCheck aria-hidden="true" />
          </IconLink>
        )}
        <SignOutButton compact />
      </div>
    </div>
  );
}

function IconLink({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className={buttonVariants({
        variant: "ghost",
        size: "icon-sm",
        className: "text-current hover:bg-sidebar-accent hover:text-current",
      })}
    >
      {children}
    </Link>
  );
}
