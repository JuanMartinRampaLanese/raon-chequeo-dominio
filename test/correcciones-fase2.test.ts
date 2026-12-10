import { readFileSync } from "node:fs";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import InformePage from "@/app/d/[dominio]/page";
import Inicio from "@/app/page";
import { NOMBRES_CORTOS_CONTROL } from "@/components/informe-vista";
import { crearNonce, politicaDeContenido } from "@/lib/seguridad/csp";
import { obtenerUrlSitio } from "@/lib/sitio";
import { enlaceRevisionDominio } from "@/lib/whatsapp";
import nextConfig from "@/next.config";

function htmlInicio(
  searchParams: Record<string, string | string[] | undefined> = {},
) {
  return Inicio({ searchParams: Promise.resolve(searchParams) }).then((vista) =>
    renderToStaticMarkup(vista),
  );
}

function htmlInformeInvalido(dominio: string) {
  return InformePage({
    params: Promise.resolve({ dominio }),
    searchParams: Promise.resolve({}),
  }).then((vista) => renderToStaticMarkup(vista));
}

describe("CSP propia", () => {
  it("usa un nonce impredecible y no permite scripts inseguros en producción", () => {
    const primero = crearNonce();
    const segundo = crearNonce();
    const politica = politicaDeContenido(primero, false);
    const scripts = politica
      .split("; ")
      .find((directiva) => directiva.startsWith("script-src"));

    expect(primero).toMatch(/^[A-Za-z0-9+/]{22}==$/u);
    expect(segundo).not.toBe(primero);
    expect(scripts).toContain(`'nonce-${primero}'`);
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
    expect(politica).toContain("frame-ancestors 'none'");
    expect(nextConfig.poweredByHeader).toBe(false);
  });
});

describe("correcciones de presentación", () => {
  it("nombra los siete segmentos del semáforo sin iniciales ambiguas", () => {
    expect(Object.values(NOMBRES_CORTOS_CONTROL)).toEqual([
      "SPF",
      "DKIM",
      "DMARC",
      "HTTPS",
      "Certificado",
      "Encabezados",
      "Versiones",
    ]);
  });

  it("muestra la casilla gratuita como aviso informativo con WhatsApp", async () => {
    const html = await htmlInicio({
      error: "casilla_gratuita",
      entrada: "persona@gmail.com",
    });

    expect(html).toContain("aviso-informativo");
    expect(html).toContain("Consultar por WhatsApp");
    expect(html).not.toContain("mensaje-error");
  });

  it("incluye el ejemplo pedido en el campo y el ícono del sitio", async () => {
    expect(await htmlInicio()).toContain('placeholder="tuempresa.com.uy"');

    const icono = readFileSync(
      new URL("../app/icon.svg", import.meta.url),
      "utf8",
    );
    expect(icono).toContain("#14213D");
    expect(icono).toContain("#F7F8FA");
  });
});

describe("errores específicos del informe", () => {
  it.each([
    ["192.168.0.1", "Escribí un dominio, no una dirección IP."],
    [
      "com.uy",
      "Eso es una terminación, escribí el dominio completo (por ejemplo, tuempresa.com.uy).",
    ],
    [
      "persona%40gmail.com",
      "Usás una casilla gratuita, así que no hay un dominio tuyo para revisar.",
    ],
  ])("muestra el mensaje propio para %s", async (dominio, mensaje) => {
    expect(await htmlInformeInvalido(dominio)).toContain(mensaje);
  });

  it("ofrece WhatsApp cuando la ruta contiene una casilla gratuita", async () => {
    expect(await htmlInformeInvalido("persona%40gmail.com")).toContain(
      "Consultar por WhatsApp",
    );
  });
});

describe("direcciones públicas", () => {
  it("elige metadataBase por ambiente y conserva el orden de prioridad", () => {
    expect(
      obtenerUrlSitio({
        NEXT_PUBLIC_SITIO_URL: "https://chequeo.example/ruta",
        VERCEL_PROJECT_PRODUCTION_URL: "proyecto.vercel.app",
      }).href,
    ).toBe("https://chequeo.example/ruta");
    expect(
      obtenerUrlSitio({
        VERCEL_PROJECT_PRODUCTION_URL: "proyecto.vercel.app",
      }).href,
    ).toBe("https://proyecto.vercel.app/");
    expect(obtenerUrlSitio({}).href).toBe("http://localhost:3000/");
  });

  it("arma el mensaje de WhatsApp con el dominio mostrado y sus tildes", () => {
    const enlace = new URL(
      enlaceRevisionDominio("ñandú.example", "598 12 345 678"),
    );

    expect(enlace.pathname).toBe("/59812345678");
    expect(enlace.searchParams.get("text")).toBe(
      "Hola, hice el chequeo de ñandú.example en la web de RAON y quiero ayuda para arreglar lo que salió.",
    );
    expect(enlace.searchParams.get("text")).not.toContain("xn--");
  });
});
