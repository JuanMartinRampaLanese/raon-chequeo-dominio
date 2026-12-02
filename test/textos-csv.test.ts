import { describe, expect, it } from "vitest";

import { crearCsv } from "@/lib/consola";
import { completarPlantilla, formatearFecha } from "@/lib/textos";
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
