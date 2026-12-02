import type { Metadata } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";
import { z } from "zod";

import { Cabecera } from "@/components/cabecera";
import { EstadoError } from "@/components/estado-error";
import { EsqueletoInforme } from "@/components/esqueleto-informe";
import { InformeVista } from "@/components/informe-vista";
import { Pie } from "@/components/pie";
import { normalizar } from "@/lib/dominio";
import type { Informe } from "@/lib/modelo";
import {
  ErrorServicio,
  obtenerInforme,
  obtenerIpPublica,
  selectorSchema,
} from "@/lib/servicio";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

export const metadata: Metadata = {
  title: "Informe de dominio | RAON",
  robots: { index: false, follow: false },
};

const dominioSchema = z.string();

interface InformePageProps {
  params: Promise<{ dominio: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function InformeServidor({
  dominio,
  selector,
}: {
  dominio: string;
  selector?: string;
}) {
  let resultado: Informe | ErrorServicio;
  try {
    const encabezados = await headers();
    resultado = await obtenerInforme(dominio, {
      ...(selector ? { selector } : {}),
      ip: obtenerIpPublica(encabezados),
    });
  } catch (error) {
    if (error instanceof ErrorServicio) {
      resultado = error;
    } else {
      throw error;
    }
  }

  if (resultado instanceof ErrorServicio) {
    return (
      <EstadoError codigo={resultado.codigo} mensaje={resultado.message} />
    );
  }
  return <InformeVista informe={resultado} selector={selector} />;
}

export default async function InformePage({
  params,
  searchParams,
}: InformePageProps) {
  const parametros = await params;
  const consulta = await searchParams;
  const dominioValidado = dominioSchema.safeParse(parametros.dominio);
  let dominioDecodificado: string | null = null;
  if (dominioValidado.success) {
    try {
      dominioDecodificado = decodeURIComponent(dominioValidado.data);
    } catch {
      dominioDecodificado = null;
    }
  }
  const selectorCrudo =
    typeof consulta.selector === "string" && consulta.selector !== ""
      ? consulta.selector
      : undefined;
  const selectorValidado = selectorCrudo
    ? selectorSchema.safeParse(selectorCrudo)
    : undefined;
  const normalizado = dominioDecodificado
    ? normalizar(dominioDecodificado)
    : null;

  if (!normalizado || !normalizado.ok) {
    const error = normalizado?.error ?? {
      codigo: "caracteres_invalidos" as const,
      mensaje: "No pudimos reconocer ese dominio. Revisá cómo lo escribiste.",
    };
    return (
      <>
        <Cabecera />
        <main id="contenido">
          <EstadoError codigo={error.codigo} mensaje={error.mensaje} />
        </main>
        <Pie />
      </>
    );
  }

  if (selectorValidado && !selectorValidado.success) {
    return (
      <>
        <Cabecera />
        <main id="contenido">
          <EstadoError
            codigo="caracteres_invalidos"
            mensaje={
              selectorValidado.error.issues[0]?.message ??
              "Revisá el selector DKIM."
            }
          />
        </main>
        <Pie />
      </>
    );
  }

  return (
    <>
      <Cabecera />
      <main id="contenido">
        <Suspense
          fallback={
            <EsqueletoInforme dominio={normalizado.valor.dominioMostrado} />
          }
        >
          <InformeServidor
            dominio={normalizado.valor.dominio}
            selector={
              selectorValidado?.success ? selectorValidado.data : undefined
            }
          />
        </Suspense>
      </main>
      <Pie />
    </>
  );
}
