import { describe, expect, it } from "vitest";

import { evaluarSpf } from "@/lib/evaluar";
import { armarInforme } from "@/lib/informe";
import type { DatosCrudos, EntradaNormalizada } from "@/lib/modelo";

const AHORA = new Date("2026-12-01T15:00:00Z");

function datosBase(dominio = "empresa-ficticia.com.uy"): DatosCrudos {
  return {
    dominio,
    organizacional: dominio,
    mx: {
      ok: true,
      valor: [{ prioridad: 10, host: "mail.proveedor.example" }],
    },
    txtRaiz: { ok: true, valor: ["v=spf1 -all"] },
    txtIncluidos: {},
    dmarc: { ok: true, valor: ["v=DMARC1; p=reject"] },
    dmarcDe: `_dmarc.${dominio}`,
    dkim: {
      default: {
        ok: true,
        valor: ["v=DKIM1; k=ed25519; p=YWJjZA=="],
      },
    },
    web: { host: null, https: null, http: null, certificado: null },
  };
}

function conWeb(datos: DatosCrudos, final: string): DatosCrudos {
  datos.web = {
    host: datos.dominio,
    https: {
      ok: true,
      valor: {
        url: `https://${datos.dominio}/`,
        estado: 200,
        redirecciones: [final],
        urlFinal: final,
        encabezados: {
          "strict-transport-security": "max-age=31536000",
          "content-security-policy":
            "default-src 'self'; frame-ancestors 'none'",
          "x-content-type-options": "nosniff",
          "referrer-policy": "no-referrer",
        },
      },
    },
    http: { ok: false, motivo: "error" },
    certificado: {
      ok: true,
      valor: {
        valido: true,
        emisor: "Autoridad inventada",
        venceEl: "2027-03-31T15:00:00.000Z",
        nombres: [datos.dominio],
        protocolo: "TLSv1.3",
      },
    },
  };
  return datos;
}

function entrada(datos: DatosCrudos): EntradaNormalizada {
  return {
    dominio: datos.dominio,
    dominioMostrado: datos.dominio,
    organizacional: datos.organizacional,
  };
}

describe("correcciones puras de la revisión", () => {
  it("no agrega nota al redirigir dentro del mismo dominio registrable", () => {
    const datos = conWeb(datosBase(), "https://www.empresa-ficticia.com.uy/");
    expect(
      armarInforme(datos, entrada(datos), AHORA, 1).web.nota,
    ).toBeUndefined();
  });

  it("agrega nota al cambiar de dominio registrable", () => {
    const datos = conWeb(datosBase(), "https://sitio.constructor.example.com/");
    expect(armarInforme(datos, entrada(datos), AHORA, 1).web.nota).toContain(
      "sitio.constructor.example.com",
    );
  });

  it("no confunde include:all.ejemplo con el mecanismo all", () => {
    const datos = datosBase("spf-all.example");
    datos.txtRaiz = {
      ok: true,
      valor: ["v=spf1 include:all.remitente.example"],
    };
    datos.txtIncluidos = {
      "all.remitente.example": { ok: true, valor: ["v=spf1 -all"] },
    };
    expect(evaluarSpf(datos, "otro", true)).toMatchObject({
      estado: "revisar",
      codigo: "spf.neutral",
    });
  });

  it("reconoce ptr solo cuando es un mecanismo completo", () => {
    const datos = datosBase("spf-ptr.example");
    datos.txtRaiz = {
      ok: true,
      valor: ["v=spf1 include:ptr.remitente.example -all"],
    };
    datos.txtIncluidos = {
      "ptr.remitente.example": { ok: true, valor: ["v=spf1 -all"] },
    };
    expect(evaluarSpf(datos, "otro", true).codigo).toBe("spf.ok");

    datos.txtRaiz = { ok: true, valor: ["v=spf1 ptr -all"] };
    datos.txtIncluidos = {};
    expect(evaluarSpf(datos, "otro", true).codigo).toBe("spf.ptr");
  });
});
