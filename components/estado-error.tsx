import Link from "next/link";

import type { CodigoErrorServicio } from "@/lib/servicio";

export function EstadoError({
  codigo,
  mensaje,
}: {
  codigo: CodigoErrorServicio;
  mensaje: string;
}) {
  const gratuita = codigo === "casilla_gratuita";
  const telefono = (process.env.NEXT_PUBLIC_WHATSAPP ?? "59800000000").replace(
    /\D/gu,
    "",
  );
  const whatsapp = `https://wa.me/${telefono}?text=${encodeURIComponent(
    "Hola, quiero saber cómo proteger mejor mi correo.",
  )}`;

  return (
    <section className="estado-error">
      <div className="contenedor estado-error__interior">
        <p className="sobretitulo">No pudimos mostrar el informe</p>
        <h1>{mensaje}</h1>
        <p>
          {codigo === "demasiados_pedidos"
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
