interface EntornoSitio {
  NEXT_PUBLIC_SITIO_URL?: string;
  VERCEL_PROJECT_PRODUCTION_URL?: string;
}

export function obtenerUrlSitio(
  entorno: EntornoSitio = {
    NEXT_PUBLIC_SITIO_URL: process.env.NEXT_PUBLIC_SITIO_URL,
    VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL,
  },
): URL {
  const configurada = entorno.NEXT_PUBLIC_SITIO_URL?.trim();
  if (configurada) return new URL(configurada);

  const dominioVercel = entorno.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (dominioVercel) return new URL(`https://${dominioVercel}`);

  return new URL("http://localhost:3000");
}
