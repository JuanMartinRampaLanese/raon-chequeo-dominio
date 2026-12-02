import { createElement } from "react";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { InformeVista } from "@/components/informe-vista";
import { formatearInforme } from "@/lib/consola";
import type { Hallazgo, IdControl, Informe } from "@/lib/modelo";
import { tituloPrioridades } from "@/lib/textos";

const IDS: IdControl[] = ["spf", "dkim", "dmarc"];
const HALLAZGOS: Hallazgo[] = IDS.map((id) => ({
  id,
  area: "correo",
  estado: "revisar",
  codigo: `${id}.prueba`,
  titulo: `Control ${id}`,
  resumen: `Resumen ${id}`,
  datos: {},
}));

function informeConPrioridades(cantidad: number): Informe {
  return {
    version: 1,
    dominio: "prioridades.example",
    dominioMostrado: "prioridades.example",
    fecha: "2026-12-01T15:00:00.000Z",
    correo: { proveedor: "otro", recibeCorreo: true, mx: [] },
    web: { host: null },
    general: cantidad === 0 ? "bien" : "revisar",
    hallazgos: HALLAZGOS,
    prioridades: IDS.slice(0, cantidad),
    duracionMs: 1,
  };
}

describe("título de prioridades", () => {
  it.each([
    [0, "No encontramos nada urgente para arreglar"],
    [1, "Lo que arreglaría ya"],
    [2, "Las 2 cosas que arreglaría ya"],
    [3, "Las 3 cosas que arreglaría ya"],
  ] as const)(
    "adapta el texto para %i prioridades en web y consola",
    (cantidad, titulo) => {
      const informe = informeConPrioridades(cantidad);
      const html = renderToStaticMarkup(
        createElement(InformeVista, { informe }),
      );
      const consola = formatearInforme(informe, false);

      expect(tituloPrioridades(cantidad)).toBe(titulo);
      expect(html).toContain(titulo);
      expect(consola).toContain(titulo);
      if (cantidad === 0) {
        expect(html).not.toContain('<section class="prioridades"');
      }
    },
  );
});
