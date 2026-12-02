import { describe, expect, it } from "vitest";

import {
  evaluarCertificado,
  evaluarDmarc,
  evaluarServidor,
  evaluarSpf,
} from "@/lib/evaluar";
import type { DatosCrudos } from "@/lib/modelo";

function base(): DatosCrudos {
  return {
    dominio: "limite.example",
    organizacional: "limite.example",
    mx: { ok: true, valor: [{ prioridad: 10, host: "mail.hosting.example" }] },
    txtRaiz: { ok: true, valor: ["v=spf1 -all"] },
    txtIncluidos: {},
    dmarc: { ok: true, valor: ["v=DMARC1; p=reject"] },
    dmarcDe: "_dmarc.limite.example",
    dkim: { default: { ok: true, valor: [] } },
    web: { host: null, https: null, http: null, certificado: null },
  };
}

describe("límites de certificado", () => {
  it.each([
    [21, "bien"],
    [20, "revisar"],
    [8, "revisar"],
    [7, "riesgo"],
    [0, "riesgo"],
    [-1, "riesgo"],
  ])("clasifica %i días como %s", (dias, estado) => {
    const datos = base();
    datos.web.host = datos.dominio;
    datos.web.certificado = {
      ok: true,
      valor: {
        valido: true,
        emisor: "Inventada",
        venceEl: new Date(
          Date.parse("2026-12-01T15:00:00Z") + dias * 86_400_000,
        ).toISOString(),
        nombres: [datos.dominio],
        protocolo: "TLSv1.3",
      },
    };
    expect(
      evaluarCertificado(datos, new Date("2026-12-01T15:00:00Z")).estado,
    ).toBe(estado);
  });
});

describe("límites de SPF", () => {
  it.each([
    [10, "bien"],
    [11, "riesgo"],
  ])("clasifica %i consultas", (cantidad, estado) => {
    const datos = base();
    const destinos = Array.from(
      { length: cantidad },
      (_, indice) => `i${indice}.example`,
    );
    datos.txtRaiz = {
      ok: true,
      valor: [`v=spf1 ${destinos.map((x) => `include:${x}`).join(" ")} -all`],
    };
    datos.txtIncluidos = Object.fromEntries(
      destinos.map((x) => [x, { ok: true, valor: ["v=spf1 -all"] }]),
    );
    expect(evaluarSpf(datos, "otro", true).estado).toBe(estado);
  });

  it("corta un ciclo de includes", () => {
    const datos = base();
    datos.txtRaiz = { ok: true, valor: ["v=spf1 include:a.example -all"] };
    datos.txtIncluidos = {
      "a.example": { ok: true, valor: ["v=spf1 include:b.example -all"] },
      "b.example": { ok: true, valor: ["v=spf1 include:a.example -all"] },
    };
    expect(evaluarSpf(datos, "otro", true).datos.consultas).toBe(3);
  });
});

describe("DMARC heredado", () => {
  it("usa sp al evaluar un subdominio", () => {
    const datos = base();
    datos.dominio = "ventas.empresa-ficticia.com.uy";
    datos.organizacional = "empresa-ficticia.com.uy";
    datos.dmarcDe = "_dmarc.empresa-ficticia.com.uy";
    datos.dmarc = { ok: true, valor: ["v=DMARC1; p=reject; sp=none"] };
    expect(evaluarDmarc(datos, true)).toMatchObject({
      estado: "revisar",
      codigo: "dmarc.solo_observa",
    });
  });
});

describe("soporte PHP", () => {
  it.each([
    ["2026-12-31T15:00:00Z", "revisar"],
    ["2027-01-01T15:00:00Z", "riesgo"],
  ])("PHP 8.2 al %s", (fecha, estado) => {
    const datos = base();
    datos.web.host = datos.dominio;
    datos.web.https = {
      ok: true,
      valor: {
        url: "https://limite.example/",
        estado: 200,
        redirecciones: [],
        urlFinal: "https://limite.example/",
        encabezados: { "x-powered-by": "PHP/8.2.30" },
      },
    };
    expect(evaluarServidor(datos, new Date(fecha)).estado).toBe(estado);
  });
});
