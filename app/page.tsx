import Link from "next/link";
import { z } from "zod";

import { AvisoCasillaGratuita } from "@/components/aviso-casilla-gratuita";
import { Cabecera } from "@/components/cabecera";
import { FormularioDominio } from "@/components/formulario-dominio";
import { Pie } from "@/components/pie";
import { mensajeErrorDominio } from "@/lib/dominio";
import type { CodigoErrorDominio } from "@/lib/modelo";

const consultaSchema = z.object({
  error: z
    .enum([
      "vacio",
      "muy_largo",
      "caracteres_invalidos",
      "es_ip",
      "no_publico",
      "es_sufijo",
      "casilla_gratuita",
      "inexistente",
    ])
    .optional(),
  entrada: z.string().max(2_048).optional(),
});

interface InicioProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function Inicio({ searchParams }: InicioProps) {
  const resultado = consultaSchema.safeParse(await searchParams);
  const consulta = resultado.success ? resultado.data : {};
  const codigo = consulta.error as CodigoErrorDominio | undefined;
  const mensaje = codigo ? mensajeErrorDominio(codigo) : undefined;
  const casillaGratuita = codigo === "casilla_gratuita";

  return (
    <>
      <Cabecera />
      <main id="contenido">
        <section className="hero-inicio">
          <div className="contenedor hero-inicio__grilla">
            <div className="hero-inicio__texto">
              <p className="sobretitulo">
                Chequeo gratuito de dominio y correo
              </p>
              <h1>¿Pueden mandar mails falsos a nombre de tu empresa?</h1>
              <p className="bajada">
                Revisá en segundos las señales públicas que usan los servidores
                de correo y los navegadores para confiar en tu dominio.
              </p>
              <FormularioDominio
                valorInicial={consulta.entrada ?? ""}
                mensaje={casillaGratuita ? undefined : mensaje}
              />
              {casillaGratuita && mensaje ? (
                <AvisoCasillaGratuita mensaje={mensaje} />
              ) : null}
              <p className="nota-privacidad">
                Solo miramos información pública, la misma que consulta
                cualquier servidor de correo. No guardamos lo que escribís.
              </p>
              <Link className="enlace-texto" href="/ejemplo">
                Ver un ejemplo
              </Link>
            </div>

            <aside className="panel-revision" aria-label="Qué revisamos">
              <p className="panel-revision__numero" aria-hidden="true">
                7
              </p>
              <h2>Controles claros, sin escanear tu sistema</h2>
              <ul>
                <li>
                  <span>01</span>
                  SPF, DKIM y DMARC del correo
                </li>
                <li>
                  <span>02</span>
                  HTTPS y certificado de la web
                </li>
                <li>
                  <span>03</span>
                  Encabezados y versiones visibles
                </li>
              </ul>
            </aside>
          </div>
        </section>

        <section className="metodo">
          <div className="contenedor metodo__grilla">
            <h2>Información pública, explicada para tomar una decisión.</h2>
            <div>
              <p>
                No probamos contraseñas, no buscamos subdominios y no leemos el
                contenido de tu web. Hacemos consultas pasivas y te mostramos
                primero lo que conviene resolver.
              </p>
              <Link className="enlace-texto" href="/ejemplo">
                Abrir el informe de ejemplo
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Pie />
    </>
  );
}
