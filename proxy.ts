import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { crearNonce, politicaDeContenido } from "@/lib/seguridad/csp";

export function proxy(pedido: NextRequest) {
  const nonce = crearNonce();
  const politica = politicaDeContenido(
    nonce,
    process.env.NODE_ENV === "development",
  );

  const cabeceras = new Headers(pedido.headers);
  cabeceras.set("x-nonce", nonce);
  cabeceras.set("Content-Security-Policy", politica);

  const respuesta = NextResponse.next({ request: { headers: cabeceras } });
  respuesta.headers.set("Content-Security-Policy", politica);
  return respuesta;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|icon.svg).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
