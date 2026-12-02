import type { Estado, Informe } from "@/lib/modelo";
import { nombreProveedor, tituloPrioridades } from "@/lib/textos";

const ICONOS: Record<Estado, string> = {
  bien: "✓ Bien",
  revisar: "△ Revisar",
  riesgo: "! Riesgo",
  sin_datos: "· Sin datos",
};

const COLORES: Record<Estado, string> = {
  bien: "\u001B[32m",
  revisar: "\u001B[33m",
  riesgo: "\u001B[31m",
  sin_datos: "\u001B[90m",
};

function pintar(texto: string, estado: Estado, color: boolean): string {
  return color ? `${COLORES[estado]}${texto}\u001B[0m` : texto;
}

export function formatearInforme(
  informe: Informe,
  color = !process.env.NO_COLOR,
): string {
  const lineas = [
    `RAON — ${informe.dominioMostrado}`,
    `Estado general: ${informe.general}`,
    `Correo: ${nombreProveedor(informe.correo.proveedor)}`,
  ];
  if (informe.web.nota) lineas.push(`Web: ${informe.web.nota}`);
  lineas.push("");
  if (informe.prioridades.length > 0) {
    lineas.push(`${tituloPrioridades(informe.prioridades.length)}:`);
    for (const id of informe.prioridades) {
      const item = informe.hallazgos.find((hallazgo) => hallazgo.id === id);
      if (item) lineas.push(`- ${item.titulo}: ${item.resumen}`);
    }
    lineas.push("");
  } else {
    lineas.push(tituloPrioridades(0), "");
  }
  lineas.push("Controles:");
  for (const item of informe.hallazgos) {
    lineas.push(
      `${pintar(ICONOS[item.estado], item.estado, color)} — ${item.titulo}`,
    );
    lineas.push(`  ${item.resumen}`);
    if (item.queHacer) lineas.push(`  Qué hacer: ${item.queHacer}`);
  }
  return lineas.join("\n");
}
