import { describe, expect, it } from "vitest";

import { compararInformes } from "@/lib/informe";
import type { Hallazgo, Informe } from "@/lib/modelo";

function informe(...hallazgos: Hallazgo[]): Informe {
  return {
    version: 1,
    dominio: "vigilancia.example",
    dominioMostrado: "vigilancia.example",
    fecha: "2026-12-01T15:00:00Z",
    correo: { proveedor: "otro", recibeCorreo: true, mx: [] },
    web: { host: null },
    general: "bien",
    hallazgos,
    prioridades: [],
    duracionMs: 0,
  };
}

const SPF: Hallazgo = {
  id: "spf",
  area: "correo",
  estado: "bien",
  codigo: "spf.ok",
  titulo: "SPF",
  resumen: "Registro encontrado",
  datos: { registro: "v=spf1 -all" },
};
const SIN_DATOS: Hallazgo = {
  ...SPF,
  estado: "sin_datos",
  codigo: "spf.sin_datos",
  datos: {},
};

describe("compararInformes", () => {
  it("clasifica los cambios de estado en ambas direcciones", () => {
    const antes = informe({ ...SPF, estado: "revisar", codigo: "spf.neutral" });
    const despues = informe({
      ...SPF,
      estado: "riesgo",
      codigo: "spf.ausente",
    });

    expect(compararInformes(antes, despues)).toEqual([
      {
        id: "spf",
        tipo: "empeoro",
        antes: { estado: "revisar", codigo: "spf.neutral" },
        despues: { estado: "riesgo", codigo: "spf.ausente" },
        mensaje: expect.stringContaining("pasó de Revisar a Riesgo"),
      },
    ]);
    expect(compararInformes(despues, informe(SPF))).toMatchObject([
      { tipo: "mejoro" },
    ]);
  });

  it("ignora transiciones con sin_datos, incluso si el otro control falta", () => {
    expect(compararInformes(informe(SPF), informe(SIN_DATOS))).toEqual([]);
    expect(compararInformes(informe(SIN_DATOS), informe(SPF))).toEqual([]);
    expect(compararInformes(informe(), informe(SIN_DATOS))).toEqual([]);
  });

  it("usa null para controles que aparecen o dejan de formar parte del informe", () => {
    expect(compararInformes(informe(), informe(SPF))).toMatchObject([
      { id: "spf", tipo: "cambio", antes: null, despues: { codigo: "spf.ok" } },
    ]);
    expect(compararInformes(informe(SPF), informe())).toMatchObject([
      { id: "spf", tipo: "cambio", antes: { codigo: "spf.ok" }, despues: null },
    ]);
  });

  it("detecta cambios de código aunque se mantenga el estado", () => {
    const base = { ...SPF, estado: "revisar" as const, codigo: "spf.neutral" };
    expect(
      compararInformes(informe(base), informe({ ...base, codigo: "spf.ptr" })),
    ).toMatchObject([{ tipo: "cambio" }]);
  });

  it.each(["spf", "dmarc"] as const)(
    "compara el texto del registro %s",
    (id) => {
      const control = {
        ...SPF,
        id,
        codigo: `${id}.ok`,
        datos: { registro: "anterior" },
      };
      expect(
        compararInformes(
          informe(control),
          informe({ ...control, datos: { registro: "actual" } }),
        ),
      ).toMatchObject([
        {
          id,
          tipo: "cambio",
          mensaje: `Cambió el registro ${id.toUpperCase()}.`,
        },
      ]);
    },
  );

  it("distingue un cambio de vencimiento del paso de los días", () => {
    const certificado: Hallazgo = {
      ...SPF,
      id: "certificado",
      area: "web",
      codigo: "certificado.ok",
      datos: { venceEl: "2027-01-30T00:00:00Z", dias: 60 },
    };
    const anterior = informe(certificado);
    expect(
      compararInformes(
        anterior,
        informe({
          ...certificado,
          datos: { ...certificado.datos, dias: 59 },
        }),
      ),
    ).toEqual([]);
    expect(
      compararInformes(
        anterior,
        informe({
          ...certificado,
          datos: { venceEl: "2027-04-01T00:00:00Z", dias: 120 },
        }),
      ),
    ).toMatchObject([{ id: "certificado", tipo: "cambio" }]);
  });
});
