// src/app/(app)/layout.tsx
// Shell de la aplicación autenticada: riel azul DIMA con navegación por rol y usuario, barra con el logo de DIMA, el contador
// abierto, atajos de teclado, avisos y tema, el área de trabajo y el cierre por inactividad de las cuentas con
// contraseña.
import Link from "next/link";
import { Suspense } from "react";
import { AppNav } from "@/components/app-shell/app-nav";
import { AppSidebar } from "@/components/app-shell/app-sidebar";
import { BASE_NAV } from "@/components/app-shell/nav-entries";
import { RailMark } from "@/components/app-shell/rail-mark";
import { RoleNav } from "@/components/app-shell/role-nav";
import { SidebarFx } from "@/components/app-shell/sidebar-fx";
import { SidebarUser } from "@/components/app-shell/sidebar-user";
import { DimaLogo } from "@/components/brand/dima-logo";
import { KrakenMark } from "@/components/brand/kraken-mark";
import { IdleSignOutGate } from "@/components/security/idle-sign-out-gate";
import { SearchButton } from "@/components/shortcuts/search-button";
import { ShortcutsButton } from "@/components/shortcuts/shortcuts-button";
import { ShortcutsProvider } from "@/components/shortcuts/shortcuts-provider";
import { ModeToggle } from "@/components/theme/mode-toggle";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { HeaderTimer } from "@/features/tickets/components/header-timer";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <ShortcutsProvider>
      <SidebarProvider>
        <AppSidebar
          mark={
            <Suspense
              fallback={
                <KrakenMark className="size-9 shrink-0 group-data-[collapsible=icon]:size-8" />
              }
            >
              <RailMark />
            </Suspense>
          }
          nav={
            <Suspense fallback={<AppNav entries={BASE_NAV} />}>
              <RoleNav />
            </Suspense>
          }
          fx={
            <Suspense fallback={null}>
              <SidebarFx />
            </Suspense>
          }
          user={
            <Suspense
              fallback={<Skeleton className="h-11 w-full bg-sidebar-accent" />}
            >
              <SidebarUser />
            </Suspense>
          }
        />
        {/* TRAMPA: sin min-w-0 el área de contenido crece con lo más ancho (tablero, grilla) y la página desborda. */}
        <SidebarInset className="kr-ground min-w-0">
          {/* POR QUÉ: z-30 deja la cabecera sobre lo fijo del contenido (encabezado de la grilla, temporizador, menús
            de tarjetas, z-10) al desplazar, y bajo diálogos, paneles y menús emergentes (z-50). */}
          <header className="kr-header sticky top-0 z-30 flex h-12 items-center gap-2 px-3">
            <SidebarTrigger aria-label="Mostrar u ocultar la navegación" />
            {/* POR QUÉ: en móvil el riel vive en un panel; la cabecera lleva la marca para no perder identidad. */}
            <Link
              href="/inicio"
              className="flex items-center gap-1.5 md:hidden"
            >
              <KrakenMark className="size-6" />
              <span className="font-display text-lg tracking-[-0.02em]">
                Kraken
              </span>
            </Link>
            {/* POR QUÉ: la marca de la empresa queda a la vista en toda pantalla; la de Kraken sigue en el riel. */}
            <DimaLogo className="ml-1 hidden h-5 sm:inline-flex" />
            <div className="ml-auto flex items-center gap-1">
              <SearchButton />
              <Suspense fallback={null}>
                <HeaderTimer />
              </Suspense>
              <span data-tour="avisos" className="inline-flex">
                <Suspense fallback={<Skeleton className="size-8 rounded-md" />}>
                  <NotificationBell />
                </Suspense>
              </span>
              <ShortcutsButton />
              <ModeToggle className="size-8" />
            </div>
          </header>
          <div className="flex flex-1 flex-col">{children}</div>
          <Suspense fallback={null}>
            <IdleSignOutGate />
          </Suspense>
        </SidebarInset>
      </SidebarProvider>
    </ShortcutsProvider>
  );
}
