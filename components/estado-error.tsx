import Link from "next/link";

import type { CodigoErrorServicio } from "@/lib/servicio";
import { enlaceConsultaCorreo } from "@/lib/whatsapp";

export function EstadoError({
  codigo,
  mensaje,
}: {
  codigo: CodigoErrorServicio;
  mensaje: string;
}) {
  const gratuita = codigo === "casilla_gratuita";
  const whatsapp = enlaceConsultaCorreo(process.env.NEXT_PUBLIC_WHATSAPP);

  return (
    <section className="estado-error">
      <div className="contenedor estado-error__interior">
        <p className="sobretitulo">No pudimos mostrar el informe</p>
        <h1>{gratuita ? "Usás una casilla gratuita" : mensaje}</h1>
        <p>
          {gratuita
            ? mensaje
            : codigo === "demasiados_pedidos"
              ? "El límite ayuda a que la herramienta siga disponible para todos."
              : "Podés corregir el dato o volver a intentarlo en unos minutos."}
        </p>
        <div className="fila-acciones no-imprimir">
          <Link className="boton" href="/">
            Revisar otro dominio
          </Link>
          {gratuita ? (
            <a className="boton-secundario" href={whatsapp}>
              Consultar por WhatsApp
            </a>
          ) : null}
        </div>
      </div>
    </section>
  );
}
