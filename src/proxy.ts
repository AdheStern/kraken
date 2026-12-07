// src/proxy.ts
// Redirección optimista por cookie de sesión: sin sesión → /login; con sesión, /login → inicio.
// LIMITACIÓN: solo mira la cookie; cada página valida la sesión real en el servidor.
import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

const LOGIN_PATH = "/login";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = getSessionCookie(request) !== null;
  const isLogin = pathname === LOGIN_PATH;

  if (isLogin && hasSession) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  if (!isLogin && !hasSession) {
    const url = new URL(LOGIN_PATH, request.url);
    if (pathname !== "/")
      url.searchParams.set("callbackURL", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

// TRAMPA: el navegador pide el manifiesto y el service worker de la PWA sin cookies; redirigirlos a /login
// impide instalar la app y deja la página sin conexión inalcanzable.
export const config = {
  matcher: [
    "/((?!api/auth|api/health|_next/static|_next/image|favicon.ico|icon.svg|robots.txt|opengraph-image|manifest.webmanifest|sw.js|offline.html|brand/|icons/|scripts/|.*\\.(?:png|svg|jpg|ico|webp)$).*)",
  ],
};
