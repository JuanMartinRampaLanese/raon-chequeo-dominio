import type { Estado } from "@/lib/modelo";

export const ETIQUETAS_ESTADO: Record<Estado, string> = {
  bien: "Bien",
  revisar: "Revisar",
  riesgo: "Riesgo",
  sin_datos: "Sin datos",
};

export function IconoEstado({ estado }: { estado: Estado }) {
  if (estado === "bien") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m5 12 4 4 10-10" />
      </svg>
    );
  }
  if (estado === "sin_datos") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="8" />
        <path d="M8 12h8" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3 3 20h18L12 3Z" />
      <path d="M12 9v5m0 3v.01" />
    </svg>
  );
}

export function EstadoVisible({ estado }: { estado: Estado }) {
  return (
    <span className={`estado estado--${estado}`}>
      <IconoEstado estado={estado} />
      {ETIQUETAS_ESTADO[estado]}
    </span>
  );
}
