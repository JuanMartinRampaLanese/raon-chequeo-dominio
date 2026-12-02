import { describe, expect, it } from "vitest";

import { crearCsv, formatearInforme } from "@/lib/consola";
import type { Informe } from "@/lib/modelo";
import {
  completarPlantilla,
  formatearFecha,
  nombreProveedor,
} from "@/lib/textos";
import { parsearArgumentos } from "@/scripts/chequear";

describe("textos", () => {
  it("reemplaza variables en una sola pasada", () => {
    expect(
      completarPlantilla("{dominio} {pct}", { dominio: "{pct}", pct: 100 }),
    ).toBe("{pct} 100");
  });

  it("formatea fechas para Uruguay", () => {
    expect(formatearFecha("2026-12-01T15:00:00Z")).toBe("01/12/2026");
  });

  it("muestra nombres legibles de proveedor en la consola", () => {
    expect(nombreProveedor("google")).toBe("Google Workspace");
    expect(nombreProveedor("microsoft")).toBe("Microsoft 365");
    expect(nombreProveedor("desconocido")).toBe("No pudimos consultarlo");
    const informe: Informe = {
      version: 1,
      dominio: "proveedor.example",
      dominioMostrado: "proveedor.example",
      fecha: "2026-12-01T15:00:00.000Z",
      correo: { proveedor: "google", recibeCorreo: true, mx: [] },
      web: { host: null },
      general: "bien",
      hallazgos: [],
      prioridades: [],
      duracionMs: 1,
    };
    expect(formatearInforme(informe, false)).toContain(
      "Correo: Google Workspace",
    );
    expect(formatearInforme(informe, false)).not.toContain("Correo: google");
    const conNota: Informe = {
      ...informe,
      web: {
        host: null,
        nota: "Este dominio no tiene web; revisamos solo el correo",
      },
    };
    expect(formatearInforme(conNota, false)).toContain(
      "Web: Este dominio no tiene web; revisamos solo el correo",
    );
  });
});

describe("CSV", () => {
  it("usa BOM, punto y coma, CRLF y conserva tildes", () => {
    const csv = crearCsv([
      [
        "dominio.example",
        "revisar",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "protección; útil",
      ],
    ]);
    expect(csv.startsWith("\uFEFFdominio;general;proveedor")).toBe(true);
    expect(csv).toContain('"protección; útil"');
    expect(csv.endsWith("\r\n")).toBe(true);
  });
});

describe("argumentos de consola", () => {
  it("acepta archivo, fecha y JSON", () => {
    expect(
      parsearArgumentos([
        "--archivo",
        "datos.json",
        "--ahora",
        "2026-12-01T15:00:00Z",
        "--json",
      ]),
    ).toMatchObject({
      archivo: "datos.json",
      ahora: "2026-12-01T15:00:00Z",
      json: true,
    });
  });

  it("valida el selector y exige CSV para lista", () => {
    expect(() =>
      parsearArgumentos(["dominio.uy", "--selector", "selector inválido"]),
    ).toThrow();
    expect(() => parsearArgumentos(["--lista", "dominios.txt"])).toThrow();
  });
});
