import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { armarInforme } from "@/lib/informe";
import type {
  DatosCrudos,
  EntradaNormalizada,
  Estado,
  IdControl,
} from "@/lib/modelo";

interface Esperado {
  general: "bien" | "revisar" | "riesgo";
  prioridades: IdControl[];
  proveedor: string;
  controles: Partial<Record<IdControl, { estado: Estado; codigo: string }>>;
}

const AHORA = new Date("2026-12-01T15:00:00Z");
const RAIZ = process.cwd();

describe("los 21 casos inventados", async () => {
  const archivos = (
    await readdir(join(RAIZ, "test-data", "dominios"))
  ).toSorted();

  it("incluye exactamente los 21 escenarios de la sección 17", () => {
    expect(archivos).toHaveLength(21);
    expect(archivos.every((archivo) => archivo.endsWith(".example.json"))).toBe(
      true,
    );
  });

  for (const archivo of archivos) {
    it(archivo, async () => {
      const [datosTexto, esperadoTexto] = await Promise.all([
        readFile(join(RAIZ, "test-data", "dominios", archivo), "utf8"),
        readFile(join(RAIZ, "test-data", "esperado", archivo), "utf8"),
      ]);
      const datos = JSON.parse(datosTexto) as DatosCrudos;
      const esperado = JSON.parse(esperadoTexto) as Esperado;
      const entrada: EntradaNormalizada = {
        dominio: datos.dominio,
        dominioMostrado: datos.dominio,
        organizacional: datos.organizacional,
      };
      const informe = armarInforme(datos, entrada, AHORA, 17);
      const controles = Object.fromEntries(
        informe.hallazgos.map((hallazgo) => [
          hallazgo.id,
          { estado: hallazgo.estado, codigo: hallazgo.codigo },
        ]),
      );
      expect({
        general: informe.general,
        prioridades: informe.prioridades,
        proveedor: informe.correo.proveedor,
        controles,
      }).toEqual(esperado);
    });
  }
});
