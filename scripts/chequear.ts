import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { pathToFileURL } from "node:url";

import {
  crearCsv,
  filaError,
  filaInforme,
  formatearInforme,
} from "@/lib/consola";
import {
  dominioExiste,
  obtenerDatos,
  RedNode,
  type Red,
} from "@/lib/consultas";
import { mensajeErrorDominio, normalizar } from "@/lib/dominio";
import { armarInforme } from "@/lib/informe";
import type { DatosCrudos, EntradaNormalizada, Informe } from "@/lib/modelo";

interface Argumentos {
  dominio?: string;
  json: boolean;
  selector?: string;
  archivo?: string;
  ahora?: string;
  lista?: string;
  csv?: string;
}

type CrearRed = () => Red;

function valor(args: string[], indice: number, opcion: string): string {
  const siguiente = args[indice + 1];
  if (!siguiente || siguiente.startsWith("--"))
    throw new Error(`Falta el valor de ${opcion}.`);
  return siguiente;
}

export function parsearArgumentos(args: string[]): Argumentos {
  const salida: Argumentos = { json: false };
  for (let indice = 0; indice < args.length; indice += 1) {
    const argumento = args[indice];
    if (argumento === "--json") salida.json = true;
    else if (argumento === "--selector")
      salida.selector = valor(args, indice++, argumento);
    else if (argumento === "--archivo")
      salida.archivo = valor(args, indice++, argumento);
    else if (argumento === "--ahora")
      salida.ahora = valor(args, indice++, argumento);
    else if (argumento === "--lista")
      salida.lista = valor(args, indice++, argumento);
    else if (argumento === "--csv")
      salida.csv = valor(args, indice++, argumento);
    else if (argumento?.startsWith("--"))
      throw new Error(`Opción desconocida: ${argumento}`);
    else if (!salida.dominio && argumento) salida.dominio = argumento;
    else throw new Error(`Argumento inesperado: ${argumento}`);
  }
  if (salida.selector && !/^[a-z0-9.-]{1,63}$/iu.test(salida.selector)) {
    throw new Error(
      "El selector DKIM solo puede tener letras, números, guiones y puntos (máximo 63).",
    );
  }
  if (salida.lista && !salida.csv)
    throw new Error("El modo lista requiere --csv salida.csv.");
  if (salida.archivo && salida.lista)
    throw new Error("--archivo y --lista no se pueden combinar.");
  return salida;
}

function fechaArgumento(valorFecha?: string): Date {
  const fecha = valorFecha ? new Date(valorFecha) : new Date();
  if (Number.isNaN(fecha.getTime()))
    throw new Error("La fecha de --ahora no es válida.");
  return fecha;
}

async function desdeArchivo(ruta: string, ahora: Date): Promise<Informe> {
  const datos = JSON.parse(
    await readFile(resolve(ruta), "utf8"),
  ) as DatosCrudos;
  const entrada: EntradaNormalizada = {
    dominio: datos.dominio,
    dominioMostrado: datos.dominio,
    organizacional: datos.organizacional,
  };
  return armarInforme(datos, entrada, ahora, 0);
}

async function desdeDominio(
  texto: string,
  selector: string | undefined,
  ahora: Date,
  red: Red,
): Promise<Informe> {
  const normalizado = normalizar(texto);
  if (!normalizado.ok)
    throw Object.assign(new Error(normalizado.error.mensaje), {
      codigo: normalizado.error.codigo,
    });
  const existe = await dominioExiste(normalizado.valor.organizacional, red);
  if (!existe.ok)
    throw Object.assign(new Error("No pudimos consultar el dominio ahora."), {
      codigo: "no_se_pudo",
    });
  if (!existe.valor) {
    throw Object.assign(new Error(mensajeErrorDominio("inexistente")), {
      codigo: "inexistente",
    });
  }
  const inicio = performance.now();
  const datos = await obtenerDatos(normalizado.valor, { selector }, red);
  return armarInforme(
    datos,
    normalizado.valor,
    ahora,
    Math.round(performance.now() - inicio),
  );
}

async function ejecutarLista(
  argumentos: Argumentos,
  ahora: Date,
  crearRed: CrearRed,
): Promise<void> {
  const contenido = await readFile(resolve(argumentos.lista ?? ""), "utf8");
  const dominios = contenido
    .split(/\r?\n/u)
    .map((linea) => linea.trim())
    .filter((linea) => linea && !linea.startsWith("#"));
  const filas: string[][] = [];
  for (const [indice, dominio] of dominios.entries()) {
    try {
      filas.push(
        filaInforme(
          await desdeDominio(dominio, argumentos.selector, ahora, crearRed()),
        ),
      );
    } catch (error) {
      const codigo =
        typeof error === "object" && error !== null && "codigo" in error
          ? String(error.codigo)
          : "error";
      filas.push(
        filaError(
          dominio,
          codigo,
          error instanceof Error ? error.message : "Error desconocido",
        ),
      );
    }
    if (indice < dominios.length - 1)
      await new Promise((resolveEspera) => setTimeout(resolveEspera, 1_000));
  }
  await writeFile(resolve(argumentos.csv ?? ""), crearCsv(filas), "utf8");
}

export async function main(
  args = process.argv.slice(2),
  crearRed: CrearRed = () => new RedNode(),
): Promise<void> {
  const argumentos = parsearArgumentos(args);
  const ahora = fechaArgumento(argumentos.ahora);
  if (argumentos.lista) {
    await ejecutarLista(argumentos, ahora, crearRed);
    return;
  }
  const informe = argumentos.archivo
    ? await desdeArchivo(argumentos.archivo, ahora)
    : argumentos.dominio
      ? await desdeDominio(
          argumentos.dominio,
          argumentos.selector,
          ahora,
          crearRed(),
        )
      : (() => {
          throw new Error(
            "Uso: npm run chequear -- dominio | --archivo datos.json | --lista dominios.txt --csv salida.csv",
          );
        })();
  console.log(
    argumentos.json
      ? JSON.stringify(informe, null, 2)
      : formatearInforme(informe),
  );
}

const ejecutadoDirectamente =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (ejecutadoDirectamente) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Error desconocido");
    process.exitCode = 1;
  });
}
