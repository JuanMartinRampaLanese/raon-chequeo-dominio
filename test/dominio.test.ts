import { describe, expect, it } from "vitest";

import { normalizar } from "@/lib/dominio";

describe("normalizar", () => {
  it.each([
    ["RAON.uy", "raon.uy"],
    ["https://www.raon.uy/contacto?x=1", "raon.uy"],
    ["contacto@raon.uy", "raon.uy"],
    ["raon.uy.", "raon.uy"],
  ])("normaliza %s", (entrada, dominio) => {
    expect(normalizar(entrada)).toMatchObject({
      ok: true,
      valor: { dominio, organizacional: "raon.uy" },
    });
  });

  it("convierte IDN a punycode y conserva el nombre mostrado", () => {
    const resultado = normalizar("ñandú.com.uy");
    expect(resultado).toMatchObject({
      ok: true,
      valor: { dominioMostrado: "ñandú.com.uy" },
    });
    if (resultado.ok) expect(resultado.valor.dominio).toMatch(/^xn--/u);
  });

  it.each([
    ["192.168.0.1", "es_ip"],
    ["localhost", "no_publico"],
    ["algo.local", "no_publico"],
    ["com.uy", "es_sufijo"],
    [`${"a".repeat(250)}.com`, "muy_largo"],
    ["juan@gmail.com", "casilla_gratuita"],
  ])("rechaza %s con %s", (entrada, codigo) => {
    expect(normalizar(entrada)).toMatchObject({ ok: false, error: { codigo } });
  });
});
