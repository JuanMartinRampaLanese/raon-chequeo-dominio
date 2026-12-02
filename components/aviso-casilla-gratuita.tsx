import { enlaceConsultaCorreo } from "@/lib/whatsapp";

export function AvisoCasillaGratuita({ mensaje }: { mensaje: string }) {
  const whatsapp = enlaceConsultaCorreo(process.env.NEXT_PUBLIC_WHATSAPP);

  return (
    <aside
      className="aviso-informativo"
      aria-labelledby="titulo-aviso-casilla"
      role="status"
    >
      <div>
        <p className="aviso-informativo__titulo" id="titulo-aviso-casilla">
          Tu correo no tiene un dominio propio para revisar
        </p>
        <p>{mensaje}</p>
      </div>
      <a className="boton-secundario" href={whatsapp}>
        Consultar por WhatsApp
      </a>
    </aside>
  );
}
