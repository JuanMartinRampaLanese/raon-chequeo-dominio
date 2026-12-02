import { describe, expect, it } from "vitest";

import { evaluarDkim, evaluarEncabezados } from "@/lib/evaluar";
import type { DatosCrudos } from "@/lib/modelo";
import datosDkimCorta from "@/test-data/dominios/dkim-corta.example.json";

function datosConEncabezados(encabezados: Record<string, string>): DatosCrudos {
  return {
    ...(structuredClone(datosDkimCorta) as DatosCrudos),
    web: {
      host: "encabezados.example",
      https: {
        ok: true,
        valor: {
          url: "https://encabezados.example/",
          estado: 200,
          redirecciones: [],
          urlFinal: "https://encabezados.example/",
          encabezados,
        },
      },
      http: null,
      certificado: null,
    },
  };
}

describe("ajustes de textos técnicos", () => {
  it("describe la firma corta sin indicar que hay que activar DKIM", () => {
    const hallazgo = evaluarDkim(
      structuredClone(datosDkimCorta) as DatosCrudos,
      "google",
      true,
    );

    expect(hallazgo.queHacer).toBe(
      "La firma default usa una clave de 1024 bits. Pedile a quien te da ese servicio que la cambie por una de 2048 bits.",
    );
    expect(hallazgo.queHacer).not.toContain("Activá");
  });

  it.each([
    [
      "HSTS",
      (encabezados: Record<string, string>) => {
        delete encabezados["strict-transport-security"];
      },
      "Strict-Transport-Security: max-age=15552000",
    ],
    [
      "CSP",
      (encabezados: Record<string, string>) => {
        delete encabezados["content-security-policy"];
      },
      "Content-Security-Policy: frame-ancestors 'none'",
    ],
    [
      "nosniff",
      (encabezados: Record<string, string>) => {
        delete encabezados["x-content-type-options"];
      },
      "X-Content-Type-Options: nosniff",
    ],
    [
      "clickjacking",
      (encabezados: Record<string, string>) => {
        encabezados["content-security-policy"] = "default-src 'self'";
        delete encabezados["x-frame-options"];
      },
      "X-Frame-Options: DENY",
    ],
    [
      "referrer",
      (encabezados: Record<string, string>) => {
        delete encabezados["referrer-policy"];
      },
      "Referrer-Policy: no-referrer",
    ],
  ] as const)(
    "muestra solo el encabezado faltante para %s",
    (_nombre, quitar, esperado) => {
      const encabezados: Record<string, string> = {
        "strict-transport-security": "max-age=31536000",
        "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
        "x-content-type-options": "nosniff",
        "x-frame-options": "DENY",
        "referrer-policy": "no-referrer",
      };
      quitar(encabezados);

      const hallazgo = evaluarEncabezados(datosConEncabezados(encabezados));

      expect(hallazgo.codigo).toBe("encabezados.faltan");
      expect(hallazgo.detalle).toBe(esperado);
    },
  );
});
