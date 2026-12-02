import { describe, expect, it } from "vitest";

import type { Informe } from "@/lib/modelo";
import { ErrorServicio, manejarChequeo } from "@/lib/servicio";

const INFORME: Informe = {
  version: 1,
  dominio: "empresa.example.com",
  dominioMostrado: "empresa.example.com",
  fecha: "2026-12-01T15:00:00.000Z",
  correo: { proveedor: "ninguno", recibeCorreo: false, mx: [] },
  web: { host: null, nota: "Este dominio no tiene web" },
  general: "bien",
  hallazgos: [],
  prioridades: [],
  duracionMs: 12,
};

function pedido(consulta: string): Request {
  return new Request(`http://localhost/api/chequeo${consulta}`, {
    headers: { "x-forwarded-for": "198.51.100.9, 10.0.0.1" },
  });
}

describe("GET /api/chequeo", () => {
  it("devuelve el informe, no habilita CORS y evita caché", async () => {
    let opcionesRecibidas: { selector?: string; ip: string } | undefined;
    const respuesta = await manejarChequeo(
      pedido("?dominio=empresa.example.com&selector=correo"),
      (_dominio, opciones) => {
        opcionesRecibidas = opciones;
        return Promise.resolve(INFORME);
      },
    );

    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual(INFORME);
    expect(respuesta.headers.get("cache-control")).toBe("no-store");
    expect(respuesta.headers.has("access-control-allow-origin")).toBe(false);
    expect(opcionesRecibidas).toEqual({
      selector: "correo",
      ip: "198.51.100.9",
    });
  });

  it("rechaza con Zod un selector inválido", async () => {
    const respuesta = await manejarChequeo(
      pedido("?dominio=empresa.example.com&selector=selector%20inv%C3%A1lido"),
      () => Promise.resolve(INFORME),
    );
    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toMatchObject({
      error: "caracteres_invalidos",
    });
  });

  it.each([
    ["es_ip", 400],
    ["casilla_gratuita", 400],
    ["inexistente", 404],
    ["no_se_pudo", 503],
  ] as const)("mapea %s al estado %i", async (codigo, estado) => {
    const respuesta = await manejarChequeo(
      pedido("?dominio=empresa.example.com"),
      () => Promise.reject(new ErrorServicio(codigo, "Mensaje de prueba")),
    );
    expect(respuesta.status).toBe(estado);
    expect(await respuesta.json()).toEqual({
      error: codigo,
      mensaje: "Mensaje de prueba",
    });
  });

  it("incluye Retry-After al limitar pedidos", async () => {
    const respuesta = await manejarChequeo(
      pedido("?dominio=empresa.example.com"),
      () => Promise.reject(ErrorServicio.limite(37)),
    );
    expect(respuesta.status).toBe(429);
    expect(respuesta.headers.get("retry-after")).toBe("37");
    expect(await respuesta.json()).toMatchObject({
      error: "demasiados_pedidos",
    });
  });

  it.each([
    ["Bearer clave-de-prueba", "clave-de-prueba", 200],
    ["bearer clave-de-prueba", "clave-de-prueba", 200],
    ["Bearer clave-de-pruebb", "clave-de-prueba", 429],
    ["Bearer corta", "clave-de-prueba", 429],
    ["Basic clave-de-prueba", "clave-de-prueba", 429],
    ["Bearer clave-de-prueba, Bearer otra", "clave-de-prueba", 429],
    ["Bearer clave-de-prueba", "", 429],
    [null, "clave-de-prueba", 429],
  ] as const)(
    "aplica el límite según Authorization (%s)",
    async (authorization, clave, estado) => {
      const request = pedido("?dominio=empresa.example.com");
      if (authorization) request.headers.set("authorization", authorization);
      const respuesta = await manejarChequeo(
        request,
        async (_dominio, opciones) => {
          if (!opciones.omitirLimitePublico) throw ErrorServicio.limite(37);
          return INFORME;
        },
        clave,
      );
      expect(respuesta.status).toBe(estado);
      expect(respuesta.headers.get("cache-control")).toBe("no-store");
      expect(respuesta.headers.get("retry-after")).toBe(
        estado === 429 ? "37" : null,
      );
    },
  );
});
