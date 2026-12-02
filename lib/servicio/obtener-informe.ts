import { dominioExiste, obtenerDatos, RedNode } from "@/lib/consultas";
import type { Red } from "@/lib/consultas";
import { normalizar } from "@/lib/dominio";
import { armarInforme, ErrorInforme } from "@/lib/informe";
import type { Informe } from "@/lib/modelo";

import { ErrorServicio } from "./errores";
import { selectorSchema } from "./validacion";

const DIEZ_MINUTOS = 10 * 60 * 1_000;
const UN_MINUTO = 60 * 1_000;
const MAXIMO_CACHE = 500;
const MAXIMO_SIMULTANEAS = 3;
const TIEMPO_MAXIMO = 12_000;

interface EntradaCache {
  informe: Informe;
  venceEn: number;
}

export interface OpcionesInforme {
  selector?: string;
  ip?: string;
  omitirLimitePublico?: boolean;
}

export interface DependenciasServicio {
  crearRed: () => Red;
  ahora: () => Date;
  ahoraMs: () => number;
}

const DEPENDENCIAS_REALES: DependenciasServicio = {
  crearRed: () => new RedNode(),
  ahora: () => new Date(),
  ahoraMs: () => Date.now(),
};

export class ServicioChequeo {
  private readonly cache = new Map<string, EntradaCache>();
  private readonly pedidosPorIp = new Map<string, number[]>();
  private pedidosGlobales: number[] = [];
  private activas = 0;
  private readonly espera: Array<() => void> = [];

  constructor(
    private readonly dependencias: DependenciasServicio = DEPENDENCIAS_REALES,
  ) {}

  async obtenerInforme(
    texto: string,
    opciones: OpcionesInforme = {},
  ): Promise<Informe> {
    const entrada = normalizar(texto);
    if (!entrada.ok) throw ErrorServicio.dominio(entrada.error);

    const selector = opciones.selector
      ? selectorSchema.parse(opciones.selector)
      : undefined;
    const clave = `${entrada.valor.dominio}|${selector ?? ""}`;
    const ahoraMs = this.dependencias.ahoraMs();
    const cacheado = this.leerCache(clave, ahoraMs);
    if (cacheado) {
      return {
        ...cacheado,
        dominioMostrado: entrada.valor.dominioMostrado,
      };
    }

    if (!opciones.omitirLimitePublico) {
      this.registrarPedido(opciones.ip ?? "desconocida", ahoraMs);
    }
    const liberar = await this.adquirirTurno();
    const inicio = this.dependencias.ahoraMs();
    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), TIEMPO_MAXIMO);
    try {
      const red = this.dependencias.crearRed();
      const existe = await dominioExiste(
        entrada.valor.organizacional,
        red,
        controlador.signal,
      );
      if (!existe.ok) throw ErrorServicio.temporal();
      if (!existe.valor) {
        throw new ErrorServicio(
          "inexistente",
          "Ese dominio no existe. Revisá cómo lo escribiste.",
        );
      }

      const datos = await obtenerDatos(
        entrada.valor,
        {
          ...(selector ? { selector } : {}),
          signal: controlador.signal,
          tiempoMaximoMs: TIEMPO_MAXIMO,
        },
        red,
      );
      const informe = armarInforme(
        datos,
        entrada.valor,
        this.dependencias.ahora(),
        Math.max(0, this.dependencias.ahoraMs() - inicio),
      );
      this.guardarCache(clave, informe, this.dependencias.ahoraMs());
      return informe;
    } catch (error) {
      if (error instanceof ErrorServicio) throw error;
      if (error instanceof ErrorInforme || controlador.signal.aborted) {
        throw ErrorServicio.temporal();
      }
      throw error;
    } finally {
      clearTimeout(temporizador);
      liberar();
    }
  }

  private leerCache(clave: string, ahoraMs: number): Informe | null {
    const entrada = this.cache.get(clave);
    if (!entrada) return null;
    if (entrada.venceEn <= ahoraMs) {
      this.cache.delete(clave);
      return null;
    }
    return entrada.informe;
  }

  private guardarCache(clave: string, informe: Informe, ahoraMs: number): void {
    for (const [claveGuardada, entrada] of this.cache) {
      if (entrada.venceEn <= ahoraMs) this.cache.delete(claveGuardada);
    }
    if (!this.cache.has(clave) && this.cache.size >= MAXIMO_CACHE) {
      const primera = this.cache.keys().next().value as string | undefined;
      if (primera) this.cache.delete(primera);
    }
    this.cache.set(clave, { informe, venceEn: ahoraMs + DIEZ_MINUTOS });
  }

  private registrarPedido(ip: string, ahoraMs: number): void {
    for (const [ipGuardada, marcas] of this.pedidosPorIp) {
      const vigentes = marcas.filter((marca) => ahoraMs - marca < DIEZ_MINUTOS);
      if (vigentes.length === 0) this.pedidosPorIp.delete(ipGuardada);
      else this.pedidosPorIp.set(ipGuardada, vigentes);
    }
    const globales = this.pedidosGlobales.filter(
      (marca) => ahoraMs - marca < UN_MINUTO,
    );
    const porIp = (this.pedidosPorIp.get(ip) ?? []).filter(
      (marca) => ahoraMs - marca < DIEZ_MINUTOS,
    );

    if (globales.length >= 60) {
      const espera = Math.max(
        1,
        Math.ceil((UN_MINUTO - (ahoraMs - globales[0]!)) / 1_000),
      );
      throw ErrorServicio.limite(espera);
    }
    if (porIp.length >= 10) {
      const espera = Math.max(
        1,
        Math.ceil((DIEZ_MINUTOS - (ahoraMs - porIp[0]!)) / 1_000),
      );
      throw ErrorServicio.limite(espera);
    }

    globales.push(ahoraMs);
    porIp.push(ahoraMs);
    this.pedidosGlobales = globales;
    this.pedidosPorIp.set(ip, porIp);
  }

  private async adquirirTurno(): Promise<() => void> {
    if (this.activas >= MAXIMO_SIMULTANEAS) {
      await new Promise<void>((resolve) => this.espera.push(resolve));
    } else {
      this.activas += 1;
    }

    let liberado = false;
    return () => {
      if (liberado) return;
      liberado = true;
      const siguiente = this.espera.shift();
      if (siguiente) siguiente();
      else this.activas -= 1;
    };
  }
}

const servicio = new ServicioChequeo();

export function obtenerInforme(
  texto: string,
  opciones?: OpcionesInforme,
): Promise<Informe> {
  return servicio.obtenerInforme(texto, opciones);
}
