import { describe, expect, it, vi } from "vitest";

import type { Resultado } from "@/lib/modelo";
import { ErrorServicio, ServicioChequeo } from "@/lib/servicio";

import { RedFalsa } from "./red-falsa";

const AHORA = new Date("2026-12-01T15:00:00Z");

function redDisponible(): RedFalsa {
  const red = new RedFalsa();
  red.ns.set("example.com", { ok: true, valor: ["ns1.example.net"] });
  return red;
}

describe("servicio de chequeo", () => {
  it("guarda diez minutos y un acierto de caché no cuenta para el límite", async () => {
    let reloj = AHORA.getTime();
    let creadas = 0;
    const servicio = new ServicioChequeo({
      crearRed: () => {
        creadas += 1;
        return redDisponible();
      },
      ahora: () => new Date(reloj),
      ahoraMs: () => reloj,
    });

    const primero = await servicio.obtenerInforme("cache.example.com", {
      ip: "198.51.100.1",
    });
    const segundo = await servicio.obtenerInforme("cache.example.com", {
      ip: "198.51.100.1",
    });
    expect(segundo).toEqual(primero);
    expect(creadas).toBe(1);

    reloj += 10 * 60 * 1_000 + 1;
    await servicio.obtenerInforme("cache.example.com", {
      ip: "198.51.100.1",
    });
    expect(creadas).toBe(2);
  });

  it("limita a diez revisiones por IP cada diez minutos", async () => {
    const reloj = AHORA.getTime();
    const servicio = new ServicioChequeo({
      crearRed: redDisponible,
      ahora: () => new Date(reloj),
      ahoraMs: () => reloj,
    });

    for (let indice = 0; indice < 10; indice += 1) {
      await servicio.obtenerInforme(`dominio-${indice}.example.com`, {
        ip: "198.51.100.2",
      });
    }

    await expect(
      servicio.obtenerInforme("dominio-10.example.com", {
        ip: "198.51.100.2",
      }),
    ).rejects.toMatchObject<Partial<ErrorServicio>>({
      codigo: "demasiados_pedidos",
      reintentarEn: 600,
    });
  });

  it("limita a sesenta revisiones globales por minuto", async () => {
    const reloj = AHORA.getTime();
    const servicio = new ServicioChequeo({
      crearRed: redDisponible,
      ahora: () => new Date(reloj),
      ahoraMs: () => reloj,
    });

    for (let indice = 0; indice < 60; indice += 1) {
      await servicio.obtenerInforme(`global-${indice}.example.com`, {
        ip: `198.51.100.${indice + 20}`,
      });
    }

    await expect(
      servicio.obtenerInforme("global-60.example.com", {
        ip: "203.0.113.250",
      }),
    ).rejects.toMatchObject<Partial<ErrorServicio>>({
      codigo: "demasiados_pedidos",
      reintentarEn: 60,
    });

    await expect(
      servicio.obtenerInforme("vigilancia.example.com", {
        ip: "203.0.113.250",
        omitirLimitePublico: true,
      }),
    ).resolves.toMatchObject({ dominio: "vigilancia.example.com" });

    await expect(
      servicio.obtenerInforme("global-61.example.com", {
        ip: "203.0.113.250",
      }),
    ).rejects.toMatchObject({ codigo: "demasiados_pedidos" });
  });

  it("mantiene como máximo tres revisiones activas y hace esperar la cuarta", async () => {
    let activas = 0;
    let maximo = 0;
    let iniciadas = 0;
    const liberar: Array<() => void> = [];

    class RedLenta extends RedFalsa {
      override async resolverNs(): Promise<Resultado<string[]>> {
        activas += 1;
        iniciadas += 1;
        maximo = Math.max(maximo, activas);
        await new Promise<void>((resolve) => liberar.push(resolve));
        activas -= 1;
        return { ok: true, valor: ["ns1.example.net"] };
      }
    }

    const reloj = AHORA.getTime();
    const servicio = new ServicioChequeo({
      crearRed: () => new RedLenta(),
      ahora: () => new Date(reloj),
      ahoraMs: () => reloj,
    });
    const pedidos = Array.from({ length: 4 }, (_, indice) =>
      servicio.obtenerInforme(`cola-${indice}.example.com`, {
        ip: `198.51.100.${indice + 10}`,
      }),
    );

    await Promise.resolve();
    await Promise.resolve();
    expect(iniciadas).toBe(3);
    expect(maximo).toBe(3);

    liberar.shift()?.();
    await vi.waitFor(() => expect(iniciadas).toBe(4));
    while (liberar.length > 0) liberar.shift()?.();

    await expect(Promise.all(pedidos)).resolves.toHaveLength(4);
    expect(maximo).toBe(3);
  });

  it("distingue un dominio inexistente de una consulta fallida", async () => {
    const reloj = AHORA.getTime();
    const inexistente = new ServicioChequeo({
      crearRed: () => new RedFalsa(),
      ahora: () => new Date(reloj),
      ahoraMs: () => reloj,
    });
    await expect(
      inexistente.obtenerInforme("inexistente.example.com"),
    ).rejects.toMatchObject({ codigo: "inexistente" });

    const fallida = new ServicioChequeo({
      crearRed: () => {
        const red = new RedFalsa();
        red.ns.set("example.com", { ok: false, motivo: "timeout" });
        return red;
      },
      ahora: () => new Date(reloj),
      ahoraMs: () => reloj,
    });
    await expect(
      fallida.obtenerInforme("timeout.example.com"),
    ).rejects.toMatchObject({ codigo: "no_se_pudo" });
  });
});
