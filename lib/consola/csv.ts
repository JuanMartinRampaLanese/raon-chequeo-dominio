import type { IdControl, Informe } from "@/lib/modelo";

export const COLUMNAS_CSV = [
  "dominio",
  "general",
  "proveedor",
  "spf",
  "dkim",
  "dmarc",
  "https",
  "certificado_dias",
  "prioridad_1",
  "prioridad_2",
  "prioridad_3",
  "resumen_principal",
] as const;

function escapar(valor: string | number): string {
  const texto = String(valor);
  return /[;"\r\n]/u.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
}

function estado(informe: Informe, id: IdControl): string {
  return informe.hallazgos.find((hallazgo) => hallazgo.id === id)?.estado ?? "";
}

export function filaInforme(informe: Informe): string[] {
  const certificado = informe.hallazgos.find(
    (hallazgo) => hallazgo.id === "certificado",
  );
  const principal = informe.hallazgos.find(
    (hallazgo) => hallazgo.id === informe.prioridades[0],
  );
  return [
    informe.dominio,
    informe.general,
    informe.correo.proveedor,
    estado(informe, "spf"),
    estado(informe, "dkim"),
    estado(informe, "dmarc"),
    estado(informe, "https"),
    typeof certificado?.datos.dias === "number"
      ? String(certificado.datos.dias)
      : "",
    informe.prioridades[0] ?? "",
    informe.prioridades[1] ?? "",
    informe.prioridades[2] ?? "",
    principal?.resumen ?? "",
  ];
}

export function filaError(
  dominio: string,
  codigo: string,
  mensaje: string,
): string[] {
  return [dominio, codigo, "", "", "", "", "", "", "", "", "", mensaje];
}

export function crearCsv(filas: string[][]): string {
  return `\uFEFF${[COLUMNAS_CSV, ...filas].map((fila) => fila.map(escapar).join(";")).join("\r\n")}\r\n`;
}
