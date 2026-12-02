import type { Metadata } from "next";

import { Cabecera } from "@/components/cabecera";
import { InformeVista } from "@/components/informe-vista";
import { Pie } from "@/components/pie";
import { armarInforme } from "@/lib/informe";
import type { DatosCrudos } from "@/lib/modelo";
import datosGuardados from "@/test-data/dominios/estudio-contable.example.json";

export const metadata: Metadata = {
  title: "Informe de ejemplo | RAON",
  description:
    "Un informe de ejemplo con datos inventados y sin consultas de red.",
};

const AHORA = new Date("2026-12-01T15:00:00Z");

export default function Ejemplo() {
  const datos = datosGuardados as DatosCrudos;
  const informe = armarInforme(
    datos,
    {
      dominio: datos.dominio,
      dominioMostrado: datos.dominio,
      organizacional: datos.organizacional,
    },
    AHORA,
    18,
  );

  return (
    <>
      <Cabecera />
      <main id="contenido">
        <InformeVista informe={informe} ejemplo />
      </main>
      <Pie />
    </>
  );
}
