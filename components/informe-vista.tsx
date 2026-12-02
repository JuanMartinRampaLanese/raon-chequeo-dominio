import Link from "next/link";

import { formatearFecha, nombreProveedor } from "@/lib/textos";
import type { Estado, Hallazgo, IdControl, Informe } from "@/lib/modelo";

import { CopiarRegistro, ImprimirInforme } from "./acciones-cliente";
import { EstadoVisible, ETIQUETAS_ESTADO } from "./icono-estado";

const ABREVIATURAS: Record<IdControl, string> = {
  spf: "S",
  dkim: "D",
  dmarc: "D",
  https: "H",
  certificado: "C",
  encabezados: "E",
  servidor: "V",
};

function fraseGeneral(informe: Informe): string {
  const cantidad = informe.hallazgos.filter(
    (hallazgo) => hallazgo.estado === informe.general,
  ).length;
  if (informe.general === "riesgo") {
    return cantidad === 1
      ? "Hay 1 cosa para arreglar ya"
      : `Hay ${cantidad} cosas para arreglar ya`;
  }
  if (informe.general === "revisar") {
    return cantidad === 1
      ? "Está bastante bien: hay 1 cosa para mejorar"
      : `Está bastante bien: hay ${cantidad} cosas para mejorar`;
  }
  return "Está bien protegido";
}

function valorDato(valor: string | number | boolean | null): string {
  if (valor === null) return "Sin valor";
  if (typeof valor === "boolean") return valor ? "Sí" : "No";
  return String(valor);
}

function Control({ hallazgo }: { hallazgo: Hallazgo }) {
  const registro = hallazgo.registroSugerido;
  const textoRegistro = registro
    ? `${registro.tipo} ${registro.nombre} ${registro.valor}`
    : "";

  return (
    <article className={`control control--${hallazgo.estado}`}>
      <div className="control__estado">
        <EstadoVisible estado={hallazgo.estado} />
      </div>
      <div className="control__contenido">
        <h3>{hallazgo.titulo}</h3>
        <p className="control__resumen">{hallazgo.resumen}</p>
        <div className="control__detalles">
          <details>
            <summary>Qué hacer</summary>
            <div className="detalle__cuerpo">
              <p>
                {hallazgo.queHacer ??
                  "No requiere cambios según lo que pudimos revisar."}
              </p>
              {registro ? (
                <div className="registro">
                  <dl>
                    <div>
                      <dt>Tipo</dt>
                      <dd>{registro.tipo}</dd>
                    </div>
                    <div>
                      <dt>Nombre</dt>
                      <dd>{registro.nombre}</dd>
                    </div>
                    <div>
                      <dt>Valor</dt>
                      <dd>{registro.valor}</dd>
                    </div>
                  </dl>
                  <CopiarRegistro texto={textoRegistro} />
                </div>
              ) : null}
            </div>
          </details>
          <details>
            <summary>Detalle técnico</summary>
            <div className="detalle__cuerpo">
              {hallazgo.detalle ? <p>{hallazgo.detalle}</p> : null}
              <dl className="datos-tecnicos">
                {Object.entries(hallazgo.datos).map(([clave, valor]) => (
                  <div key={clave}>
                    <dt>{clave}</dt>
                    <dd>{valorDato(valor)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </details>
        </div>
        <div className="solo-impresion detalle-impresion">
          <div className="detalle-impresion__bloque">
            <p className="detalle-impresion__titulo">Qué hacer</p>
            <p>
              {hallazgo.queHacer ??
                "No requiere cambios según lo que pudimos revisar."}
            </p>
            {registro ? (
              <div className="registro">
                <dl>
                  <div>
                    <dt>Tipo</dt>
                    <dd>{registro.tipo}</dd>
                  </div>
                  <div>
                    <dt>Nombre</dt>
                    <dd>{registro.nombre}</dd>
                  </div>
                  <div>
                    <dt>Valor</dt>
                    <dd>{registro.valor}</dd>
                  </div>
                </dl>
              </div>
            ) : null}
          </div>
          <div className="detalle-impresion__bloque">
            <p className="detalle-impresion__titulo">Detalle técnico</p>
            {hallazgo.detalle ? <p>{hallazgo.detalle}</p> : null}
            <dl className="datos-tecnicos">
              {Object.entries(hallazgo.datos).map(([clave, valor]) => (
                <div key={clave}>
                  <dt>{clave}</dt>
                  <dd>{valorDato(valor)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </article>
  );
}

function SeccionControles({
  titulo,
  bajada,
  hallazgos,
}: {
  titulo: string;
  bajada: string;
  hallazgos: Hallazgo[];
}) {
  return (
    <section className="grupo-controles">
      <div className="grupo-controles__encabezado">
        <h2>{titulo}</h2>
        <p>{bajada}</p>
      </div>
      {hallazgos.length > 0 ? (
        <div className="lista-controles">
          {hallazgos.map((hallazgo) => (
            <Control hallazgo={hallazgo} key={hallazgo.id} />
          ))}
        </div>
      ) : null}
    </section>
  );
}

export function InformeVista({
  informe,
  selector,
  ejemplo = false,
}: {
  informe: Informe;
  selector?: string;
  ejemplo?: boolean;
}) {
  const prioridades = informe.prioridades
    .map((id) => informe.hallazgos.find((hallazgo) => hallazgo.id === id))
    .filter((hallazgo): hallazgo is Hallazgo => hallazgo !== undefined);
  const correo = informe.hallazgos.filter(
    (hallazgo) => hallazgo.area === "correo",
  );
  const web = informe.hallazgos.filter((hallazgo) => hallazgo.area === "web");
  const telefono = (process.env.NEXT_PUBLIC_WHATSAPP ?? "59800000000").replace(
    /\D/gu,
    "",
  );
  const mensajeWhatsapp = encodeURIComponent(
    `Hola, hice el chequeo de ${informe.dominio} en la web de RAON y quiero la revisión completa.`,
  );

  return (
    <article className="informe">
      <header className="informe__cabecera">
        <div className="contenedor">
          {ejemplo ? (
            <p className="etiqueta-ejemplo">Ejemplo con datos inventados</p>
          ) : null}
          <div className="informe__titulo">
            <div>
              <p className="sobretitulo">Informe de dominio</p>
              <h1>{informe.dominioMostrado}</h1>
              <p className="informe__fecha">
                Revisado el {formatearFecha(informe.fecha)}
              </p>
            </div>
            <div className={`general general--${informe.general}`}>
              <EstadoVisible estado={informe.general as Estado} />
              <p>{fraseGeneral(informe)}</p>
            </div>
          </div>

          <ol className="semaforo" aria-label="Estado de cada control">
            {informe.hallazgos.map((hallazgo) => (
              <li
                className={`semaforo__segmento semaforo__segmento--${hallazgo.estado}`}
                key={hallazgo.id}
                aria-label={`${hallazgo.titulo}: ${ETIQUETAS_ESTADO[hallazgo.estado]}`}
                title={`${hallazgo.titulo}: ${ETIQUETAS_ESTADO[hallazgo.estado]}`}
              >
                <span aria-hidden="true">{ABREVIATURAS[hallazgo.id]}</span>
              </li>
            ))}
          </ol>
          <p className="solo-impresion pie-impresion">
            RAON · Revisión pasiva de información pública. No reemplaza una
            auditoría.
          </p>
        </div>
      </header>

      <div className="contenedor informe__cuerpo">
        {prioridades.length > 0 ? (
          <section className="prioridades">
            <div className="prioridades__encabezado">
              <p className="sobretitulo">Prioridad</p>
              <h2>Las 3 cosas que arreglaría ya</h2>
            </div>
            <ol>
              {prioridades.map((hallazgo, indice) => (
                <li key={hallazgo.id}>
                  <span className="prioridades__numero" aria-hidden="true">
                    {String(indice + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3>{hallazgo.titulo}</h3>
                    <p>{hallazgo.resumen}</p>
                  </div>
                  <EstadoVisible estado={hallazgo.estado} />
                </li>
              ))}
            </ol>
          </section>
        ) : (
          <section className="prioridades prioridades--vacias">
            <p className="sobretitulo">Prioridad</p>
            <h2>No encontramos cambios urgentes.</h2>
            <p>Los controles revisados están bien configurados.</p>
          </section>
        )}

        <SeccionControles
          titulo="Correo"
          bajada={`Tu correo está en ${nombreProveedor(informe.correo.proveedor)}.`}
          hallazgos={correo}
        />
        <SeccionControles
          titulo="Web"
          bajada={
            informe.web.nota ??
            (informe.web.host
              ? `Revisamos ${informe.web.host}.`
              : "No encontramos una web para revisar.")
          }
          hallazgos={web}
        />

        <section className="selector-dkim no-imprimir">
          <div>
            <h2>¿Conocés tu selector DKIM?</h2>
            <p>
              Si tu proveedor usa otro nombre, escribilo para volver a revisar
              la firma.
            </p>
          </div>
          <form method="get" action={`/d/${informe.dominio}`}>
            <label htmlFor="selector">Selector DKIM</label>
            <div className="selector-dkim__fila">
              <input
                id="selector"
                name="selector"
                type="text"
                autoComplete="off"
                spellCheck={false}
                maxLength={63}
                pattern="[A-Za-z0-9.-]+"
                defaultValue={selector}
              />
              <button className="boton-secundario" type="submit">
                Revisar selector
              </button>
            </div>
          </form>
        </section>

        <section className="cta-revision no-imprimir">
          <div>
            <p className="sobretitulo">Siguiente paso</p>
            <h2>¿Querés que lo dejemos bien?</h2>
            <p>La revisión completa es gratis.</p>
          </div>
          <a
            className="boton"
            href={`https://wa.me/${telefono}?text=${mensajeWhatsapp}`}
          >
            Pedir revisión por WhatsApp
          </a>
        </section>

        <section className="acciones-informe no-imprimir">
          <ImprimirInforme />
          <Link className="enlace-texto" href="/">
            Revisar otro dominio
          </Link>
        </section>
      </div>
    </article>
  );
}
