import type { CodigoErrorDominio, ErrorDominio } from "@/lib/modelo";

export type CodigoErrorServicio =
  CodigoErrorDominio | "demasiados_pedidos" | "no_se_pudo";

const MENSAJE_LIMITE =
  "Hiciste muchas revisiones seguidas. Probá en unos minutos.";
const MENSAJE_TEMPORAL =
  "No pudimos revisar el dominio ahora. Probá en unos minutos.";

export class ErrorServicio extends Error {
  constructor(
    readonly codigo: CodigoErrorServicio,
    mensaje: string,
    readonly reintentarEn?: number,
  ) {
    super(mensaje);
    this.name = "ErrorServicio";
  }

  static dominio(error: ErrorDominio): ErrorServicio {
    return new ErrorServicio(error.codigo, error.mensaje);
  }

  static limite(reintentarEn: number): ErrorServicio {
    return new ErrorServicio(
      "demasiados_pedidos",
      MENSAJE_LIMITE,
      reintentarEn,
    );
  }

  static temporal(): ErrorServicio {
    return new ErrorServicio("no_se_pudo", MENSAJE_TEMPORAL);
  }
}
