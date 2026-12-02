import { Resolver } from "node:dns/promises";
import * as http from "node:http";
import * as https from "node:https";
import * as tls from "node:tls";

import type { Certificado, MotivoFallo, Resultado } from "@/lib/modelo";

import type { Red, RespuestaHttpCruda } from "./red";

function motivo(error: unknown): MotivoFallo {
  const codigo =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";
  const nombre = error instanceof Error ? error.name : "";
  return codigo === "ETIMEOUT" ||
    codigo === "ETIMEDOUT" ||
    nombre === "AbortError"
    ? "timeout"
    : "error";
}

function ausente(error: unknown): boolean {
  const codigo =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";
  return codigo === "ENOTFOUND" || codigo === "ENODATA";
}

function encabezadosPlanos(
  encabezados: http.IncomingHttpHeaders,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(encabezados)
      .filter(
        (entrada): entrada is [string, string | string[]] =>
          entrada[1] !== undefined,
      )
      .map(([clave, valor]) => [
        clave.toLowerCase(),
        Array.isArray(valor) ? valor.join(", ") : valor,
      ]),
  );
}

export class RedNode implements Red {
  private readonly resolver: Resolver;

  constructor(servidores = ["1.1.1.1", "8.8.8.8"]) {
    this.resolver = new Resolver({ timeout: 3_000, tries: 2 });
    this.resolver.setServers(servidores);
  }

  async resolverMx(
    dominio: string,
  ): Promise<Resultado<{ prioridad: number; host: string }[]>> {
    try {
      const valores = await this.resolver.resolveMx(dominio);
      return {
        ok: true,
        valor: valores.map(({ exchange, priority }) => ({
          prioridad: priority,
          host: exchange || ".",
        })),
      };
    } catch (error) {
      return ausente(error)
        ? { ok: true, valor: [] }
        : { ok: false, motivo: motivo(error) };
    }
  }

  async resolverTxt(nombre: string): Promise<Resultado<string[]>> {
    try {
      const valores = await this.resolver.resolveTxt(nombre);
      return { ok: true, valor: valores.map((partes) => partes.join("")) };
    } catch (error) {
      return ausente(error)
        ? { ok: true, valor: [] }
        : { ok: false, motivo: motivo(error) };
    }
  }

  async resolverNs(nombre: string): Promise<Resultado<string[]>> {
    try {
      return { ok: true, valor: await this.resolver.resolveNs(nombre) };
    } catch (error) {
      return ausente(error)
        ? { ok: true, valor: [] }
        : { ok: false, motivo: motivo(error) };
    }
  }

  async resolverIps(nombre: string): Promise<Resultado<string[]>> {
    const [v4, v6] = await Promise.allSettled([
      this.resolver.resolve4(nombre),
      this.resolver.resolve6(nombre),
    ]);
    const ips = [
      ...(v4.status === "fulfilled" ? v4.value : []),
      ...(v6.status === "fulfilled" ? v6.value : []),
    ];
    if (ips.length > 0) return { ok: true, valor: ips };
    const errores = [v4, v6]
      .filter(
        (resultado): resultado is PromiseRejectedResult =>
          resultado.status === "rejected",
      )
      .map((resultado) => resultado.reason as unknown);
    if (errores.every(ausente)) return { ok: true, valor: [] };
    return {
      ok: false,
      motivo: errores.some((error) => motivo(error) === "timeout")
        ? "timeout"
        : "error",
    };
  }

  async solicitar(
    url: URL,
    ip: string,
    signal?: AbortSignal,
  ): Promise<Resultado<RespuestaHttpCruda>> {
    const senal = signal
      ? AbortSignal.any([signal, AbortSignal.timeout(6_000)])
      : AbortSignal.timeout(6_000);
    return await new Promise((resolve) => {
      const transporte = url.protocol === "https:" ? https : http;
      const pedido = transporte.request(
        url,
        {
          method: "GET",
          headers: { "user-agent": "RAON-Chequeo/1.0 (+https://raon.uy)" },
          signal: senal,
          servername: url.protocol === "https:" ? url.hostname : undefined,
          rejectUnauthorized: false,
          lookup: (_host, _opciones, callback) =>
            callback(null, ip, ip.includes(":") ? 6 : 4),
        },
        (respuesta) => {
          const headers = encabezadosPlanos(respuesta.headers);
          respuesta.destroy();
          resolve({
            ok: true,
            valor: {
              estado: respuesta.statusCode ?? 0,
              encabezados: headers,
              ...(headers.location ? { location: headers.location } : {}),
            },
          });
        },
      );
      pedido.on("error", (error) =>
        resolve({ ok: false, motivo: motivo(error) }),
      );
      pedido.end();
    });
  }

  async obtenerCertificado(
    host: string,
    ip: string,
    signal?: AbortSignal,
  ): Promise<Resultado<Certificado>> {
    return await new Promise((resolve) => {
      const socket = tls.connect({
        host: ip,
        port: 443,
        servername: host,
        rejectUnauthorized: false,
      });
      const temporizador = setTimeout(
        () =>
          socket.destroy(
            Object.assign(new Error("Timeout"), { code: "ETIMEDOUT" }),
          ),
        6_000,
      );
      const abortar = (): void => {
        socket.destroy(
          Object.assign(new Error("Abortado"), { name: "AbortError" }),
        );
      };
      signal?.addEventListener("abort", abortar, { once: true });
      socket.once("secureConnect", () => {
        clearTimeout(temporizador);
        signal?.removeEventListener("abort", abortar);
        const certificado = socket.getPeerCertificate(true);
        const errorNombre = tls.checkServerIdentity(host, certificado);
        const error =
          (errorNombre as (Error & { code?: string }) | undefined)?.code ??
          (socket.authorizationError
            ? String(socket.authorizationError)
            : undefined);
        const nombres = certificado.subjectaltname
          ? certificado.subjectaltname
              .split(",")
              .map((nombre) => nombre.trim().replace(/^DNS:/u, ""))
              .filter(Boolean)
          : [];
        const emisorCrudo =
          certificado.issuer?.O ?? certificado.issuer?.CN ?? "Desconocido";
        const emisor = Array.isArray(emisorCrudo)
          ? emisorCrudo.join(", ")
          : emisorCrudo;
        const venceEl = certificado.valid_to
          ? new Date(certificado.valid_to).toISOString()
          : new Date(0).toISOString();
        const protocolo = socket.getProtocol() ?? "Desconocido";
        socket.destroy();
        resolve({
          ok: true,
          valor: {
            valido: socket.authorized && !errorNombre,
            ...(error ? { error } : {}),
            emisor,
            venceEl,
            nombres,
            protocolo,
          },
        });
      });
      socket.once("error", (error) => {
        clearTimeout(temporizador);
        signal?.removeEventListener("abort", abortar);
        resolve({ ok: false, motivo: motivo(error) });
      });
    });
  }
}
