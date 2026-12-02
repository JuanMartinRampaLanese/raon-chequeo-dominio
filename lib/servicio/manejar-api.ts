import { NextResponse } from "next/server";

import type { Informe } from "@/lib/modelo";

import { ErrorServicio } from "./errores";
import { obtenerInforme } from "./obtener-informe";
import { entradaSchema, obtenerIpPublica } from "./validacion";

type ObtenerInforme = (
  dominio: string,
  opciones: { selector?: string; ip: string },
) => Promise<Informe>;

const SIN_CACHE = { "Cache-Control": "no-store" };

function estadoDe(error: ErrorServicio): number {
  if (error.codigo === "inexistente") return 404;
  if (error.codigo === "demasiados_pedidos") return 429;
  if (error.codigo === "no_se_pudo") return 503;
  return 400;
}

export async function manejarChequeo(
  request: Request,
  revisar: ObtenerInforme = obtenerInforme,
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
