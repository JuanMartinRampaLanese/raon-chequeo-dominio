const TELEFONO_PREDETERMINADO = "59800000000";

function telefonoWhatsapp(configurado?: string): string {
  return (configurado ?? TELEFONO_PREDETERMINADO).replace(/\D/gu, "");
}

function enlaceWhatsapp(mensaje: string, telefono?: string): string {
  return `https://wa.me/${telefonoWhatsapp(telefono)}?text=${encodeURIComponent(mensaje)}`;
}

export function enlaceConsultaCorreo(telefono?: string): string {
  return enlaceWhatsapp(
    "Hola, quiero saber cómo proteger mejor mi correo.",
    telefono,
  );
}

export function enlaceRevisionDominio(
  dominioMostrado: string,
  telefono?: string,
): string {
  return enlaceWhatsapp(
    `Hola, hice el chequeo de ${dominioMostrado} en la web de RAON y quiero ayuda para arreglar lo que salió.`,
    telefono,
  );
}
