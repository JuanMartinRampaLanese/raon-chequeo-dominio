import { describe, expect, it } from "vitest";

import {
  obtenerDatos,
  pedirConRedirecciones,
  SELECTORES_DKIM,
  type Red,
} from "@/lib/consultas";
import type { EntradaNormalizada, Resultado } from "@/lib/modelo";

import { RedFalsa } from "./red-falsa";

describe("HTTP seguro", () => {
  it("fija la IP validada y vuelve a validar una redirección", async () => {
    const red = new RedFalsa();
    red.ips.set("publico.example", { ok: true, valor: ["1.1.1.1"] });
    red.ips.set("final.example", { ok: true, valor: ["8.8.8.8"] });
    red.respuestas.set("https://publico.example/", {
      ok: true,
      valor: {
        estado: 302,
        encabezados: { location: "https://final.example/" },
        location: "https://final.example/",
      },
    });
    red.respuestas.set("https://final.example/", {
      ok: true,
      valor: { estado: 200, encabezados: { server: "inventado" } },
    });
    const resultado = await pedirConRedirecciones(
      red,
      new URL("https://publico.example/"),
    );
    expect(resultado).toMatchObject({
      ok: true,
      valor: { urlFinal: "https://final.example/" },
    });
    expect(red.conexiones).toEqual([
      { url: "https://publico.example/", ip: "1.1.1.1" },
      { url: "https://final.example/", ip: "8.8.8.8" },
    ]);
  });

  it("rechaza una redirección privada, un puerto 8080 y más de tres saltos", async () => {
    const privada = new RedFalsa();
    privada.ips.set("publico.example", { ok: true, valor: ["1.1.1.1"] });
    privada.ips.set("127.0.0.1", { ok: true, valor: ["127.0.0.1"] });
    privada.respuestas.set("https://publico.example/", {
      ok: true,
      valor: { estado: 302, encabezados: {}, location: "http://127.0.0.1/" },
    });
    expect(
      await pedirConRedirecciones(privada, new URL("https://publico.example/")),
    ).toEqual({ ok: false, motivo: "error" });

    const puerto = new RedFalsa();
    puerto.ips.set("publico.example", { ok: true, valor: ["1.1.1.1"] });
    puerto.respuestas.set("https://publico.example/", {
      ok: true,
      valor: {
        estado: 302,
        encabezados: {},
        location: "https://publico.example:8080/",
      },
    });
    expect(
      await pedirConRedirecciones(puerto, new URL("https://publico.example/")),
    ).toEqual({ ok: false, motivo: "error" });

    const bucle = new RedFalsa();
    bucle.ips.set("publico.example", { ok: true, valor: ["1.1.1.1"] });
    for (let numero = 0; numero <= 3; numero += 1) {
      const actual =
        numero === 0
          ? "https://publico.example/"
          : `https://publico.example/${numero}`;
      bucle.respuestas.set(actual, {
        ok: true,
        valor: { estado: 302, encabezados: {}, location: `/${numero + 1}` },
      });
    }
    expect(
      await pedirConRedirecciones(bucle, new URL("https://publico.example/")),
    ).toEqual({ ok: false, motivo: "error" });
  });
});

describe("obtenerDatos", () => {
  const entrada: EntradaNormalizada = {
    dominio: "ventas.empresa-ficticia.com.uy",
    dominioMostrado: "ventas.empresa-ficticia.com.uy",
    organizacional: "empresa-ficticia.com.uy",
  };

  it("usa www si la raíz no tiene IP y hereda DMARC del organizacional", async () => {
    const red = new RedFalsa();
    red.mx.set(entrada.dominio, { ok: true, valor: [] });
    red.txt.set(entrada.dominio, { ok: true, valor: ["v=spf1 -all"] });
    red.txt.set(`_dmarc.${entrada.dominio}`, { ok: true, valor: [] });
    red.txt.set("_dmarc.empresa-ficticia.com.uy", {
      ok: true,
      valor: ["v=DMARC1; p=reject; sp=quarantine"],
    });
    red.ips.set(entrada.dominio, { ok: true, valor: [] });
    red.ips.set(`www.${entrada.dominio}`, { ok: true, valor: ["1.1.1.1"] });
    red.respuestas.set(`https://www.${entrada.dominio}/`, {
      ok: true,
      valor: { estado: 200, encabezados: {} },
    });
    red.respuestas.set(`http://www.${entrada.dominio}/`, {
      ok: false,
      motivo: "error",
    });
    const datos = await obtenerDatos(entrada, { tiempoMaximoMs: 1_000 }, red);
    expect(datos.web.host).toBe(`www.${entrada.dominio}`);
    expect(datos.dmarcDe).toBe("_dmarc.empresa-ficticia.com.uy");
    expect(datos.dmarc).toMatchObject({
      ok: true,
      valor: [expect.stringContaining("sp=quarantine")],
    });
  });

  it("prioriza cf2024-1 para Cloudflare e incluye los selectores de Proton", async () => {
    const red = new RedFalsa();
    const dominio = "selectores.example";
    const entradaCloudflare: EntradaNormalizada = {
      dominio,
      dominioMostrado: dominio,
      organizacional: dominio,
    };
    red.mx.set(dominio, {
      ok: true,
      valor: [{ prioridad: 10, host: "correo.mx.cloudflare.net" }],
    });
    red.ips.set(dominio, { ok: true, valor: [] });
    red.ips.set(`www.${dominio}`, { ok: true, valor: [] });

    await obtenerDatos(entradaCloudflare, { tiempoMaximoMs: 1_000 }, red);

    const selectores = red.consultasTxt
      .filter((nombre) => nombre.includes("._domainkey."))
      .map((nombre) => nombre.split("._domainkey.")[0]);
    expect(selectores[0]).toBe("cf2024-1");
    expect(selectores).toEqual(expect.arrayContaining([...SELECTORES_DKIM]));
    expect(selectores).toEqual(
      expect.arrayContaining(["protonmail", "protonmail2", "protonmail3"]),
    );
  });

  it("termina al vencer el tiempo aunque la red falsa nunca responda", async () => {
    const nunca = <T>(): Promise<Resultado<T>> =>
      new Promise<Resultado<T>>(() => undefined);
    const redColgada: Red = {
      resolverMx: () => nunca<{ prioridad: number; host: string }[]>(),
      resolverTxt: () => nunca<string[]>(),
      resolverNs: () => nunca<string[]>(),
      resolverIps: () => nunca<string[]>(),
      solicitar: () =>
        nunca<{
          estado: number;
          encabezados: Record<string, string>;
        }>(),
      obtenerCertificado: () =>
        nunca<{
          valido: boolean;
          emisor: string;
          venceEl: string;
          nombres: string[];
          protocolo: string;
        }>(),
    };
    const dominio = "dns-colgado.example";
    const inicio = performance.now();
    const datos = await obtenerDatos(
      {
        dominio,
        dominioMostrado: dominio,
        organizacional: dominio,
      },
      { tiempoMaximoMs: 50 },
      redColgada,
    );

    expect(performance.now() - inicio).toBeLessThan(500);
    expect(datos.mx).toEqual({ ok: false, motivo: "timeout" });
    expect(datos.txtRaiz).toEqual({ ok: false, motivo: "timeout" });
    expect(datos.dmarc).toEqual({ ok: false, motivo: "timeout" });
    expect(Object.values(datos.dkim)).not.toHaveLength(0);
    expect(
      Object.values(datos.dkim).every(
        (item) => !item.ok && item.motivo === "timeout",
      ),
    ).toBe(true);
    expect(datos.web).toMatchObject({
      https: { ok: false, motivo: "timeout" },
      http: { ok: false, motivo: "timeout" },
      certificado: { ok: false, motivo: "timeout" },
    });
  });
});
