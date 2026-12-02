import { redirect } from "next/navigation";

import { normalizar } from "@/lib/dominio";
import { entradaSchema } from "@/lib/servicio";

interface RedireccionProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function RedireccionInforme({
  searchParams,
}: RedireccionProps) {
  const parametros = await searchParams;
  const entrada = entradaSchema.safeParse({
    dominio: typeof parametros.dominio === "string" ? parametros.dominio : "",
    selector:
      typeof parametros.selector === "string" ? parametros.selector : undefined,
  });

  if (!entrada.success) {
    const original =
      typeof parametros.dominio === "string" ? parametros.dominio : "";
    redirect(
      `/?error=caracteres_invalidos&entrada=${encodeURIComponent(original)}`,
    );
  }

  const normalizado = normalizar(entrada.data.dominio);
  if (!normalizado.ok) {
    redirect(
      `/?error=${normalizado.error.codigo}&entrada=${encodeURIComponent(entrada.data.dominio)}`,
    );
  }

  const consulta = entrada.data.selector
    ? `?selector=${encodeURIComponent(entrada.data.selector)}`
    : "";
  redirect(`/d/${encodeURIComponent(normalizado.valor.dominio)}${consulta}`);
}
