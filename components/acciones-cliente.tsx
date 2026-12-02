"use client";

import { useState } from "react";

export function CopiarRegistro({ texto }: { texto: string }) {
  const [estado, setEstado] = useState<"listo" | "copiado" | "error">("listo");

  async function copiar(): Promise<void> {
    try {
      await navigator.clipboard.writeText(texto);
      setEstado("copiado");
    } catch {
      setEstado("error");
    }
  }

  return (
    <div className="accion-copiar no-imprimir">
      <button className="boton-secundario" type="button" onClick={copiar}>
        Copiar registro
      </button>
      <span className="accion-copiar__estado" role="status" aria-live="polite">
        {estado === "copiado"
          ? "Copiado"
          : estado === "error"
            ? "No se pudo copiar. Seleccionalo manualmente."
            : ""}
      </span>
    </div>
  );
}

export function ImprimirInforme() {
  return (
    <button
      className="boton-secundario no-imprimir"
      type="button"
      onClick={() => window.print()}
    >
      Imprimir o guardar en PDF
    </button>
  );
}
