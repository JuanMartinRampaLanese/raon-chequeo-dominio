import { createHash, timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";
import { z } from "zod";

import type { Informe } from "@/lib/modelo";

import { ErrorServicio } from "./errores";
import { obtenerInforme } from "./obtener-informe";
import type { OpcionesInforme } from "./obtener-informe";
import { entradaSchema, obtenerIpPublica } from "./validacion";

type ObtenerInforme = (
  dominio: string,
  opciones: OpcionesInforme & { ip: string },
) => Promise<Informe>;

const SIN_CACHE = { "Cache-Control": "no-store" };
const bearerSchema = z.string().regex(/^Bearer +[A-Za-z0-9._~+/-]+=*$/iu);

function tieneClaveValida(encabezados: Headers, clave?: string): boolean {
  if (!clave) return false;
  const autorizacion = bearerSchema.safeParse(encabezados.get("authorization"));
  if (!autorizacion.success) return false;

  // Los dos resúmenes tienen la misma longitud, incluso con tokens de distinto largo.
  const resumir = (valor: string) =>
    createHash("sha256").update(valor).digest();
  return timingSafeEqual(
    resumir(autorizacion.data.slice(7).trimStart()),
    resumir(clave),
  );
}

function estadoDe(error: ErrorServicio): number {
  if (error.codigo === "inexistente") return 404;
  if (error.codigo === "demasiados_pedidos") return 429;
  if (error.codigo === "no_se_pudo") return 503;
  return 400;
}

export async function manejarChequeo(
  request: Request,
  revisar: ObtenerInforme = obtenerInforme,
  clave = process.env.CHEQUEO_API_KEY,
): Promise<NextResponse> {
  const url = new URL(request.url);
  const entrada = entradaSchema.safeParse({
    dominio: url.searchParams.get("dominio") ?? "",
    selector: url.searchParams.get("selector") ?? undefined,
  });
  if (!entrada.success) {
    return NextResponse.json(
      {
        error: "caracteres_invalidos",
        mensaje: entrada.error.issues[0]?.message ?? "Revisá los datos.",
      },
      { status: 400, headers: SIN_CACHE },
    );
  }

  try {
    const informe = await revisar(entrada.data.dominio, {
      ...(entrada.data.selector ? { selector: entrada.data.selector } : {}),
      ip: obtenerIpPublica(request.headers),
      ...(tieneClaveValida(request.headers, clave)
        ? { omitirLimitePublico: true }
        : {}),
    });
    return NextResponse.json(informe, { headers: SIN_CACHE });
  } catch (error) {
    if (!(error instanceof ErrorServicio)) throw error;
    const headers: Record<string, string> = { ...SIN_CACHE };
    if (error.codigo === "demasiados_pedidos") {
      headers["Retry-After"] = String(error.reintentarEn ?? 60);
    }
    return NextResponse.json(
      { error: error.codigo, mensaje: error.message },
      { status: estadoDe(error), headers },
    );
  }
}
