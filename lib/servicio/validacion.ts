import { z } from "zod";

export const selectorSchema = z
  .string()
  .trim()
  .max(63)
  .regex(/^[a-z0-9.-]+$/iu, {
    message:
      "El selector DKIM solo puede tener letras, números, guiones y puntos.",
  });

export const entradaSchema = z.object({
  dominio: z.string().trim().max(2_048),
  selector: z
    .string()
    .trim()
    .transform((valor) => (valor === "" ? undefined : valor))
    .pipe(selectorSchema.optional())
    .optional(),
});

const ipSchema = z.string().trim().max(64);

export function obtenerIpPublica(encabezados: Headers): string {
  const real = encabezados.get("x-real-ip");
  const reenviada = encabezados.get("x-forwarded-for")?.split(",", 1)[0];
  const resultado = ipSchema.safeParse(real ?? reenviada ?? "desconocida");
  return resultado.success && resultado.data ? resultado.data : "desconocida";
}
