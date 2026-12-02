const NONCE_VALIDO = /^[A-Za-z0-9+/]{22}==$/u;

/** Genera 16 bytes aleatorios en base64 para identificar un solo pedido. */
export function crearNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

export function politicaDeContenido(
  nonce: string,
  desarrollo: boolean,
): string {
  if (!NONCE_VALIDO.test(nonce)) {
    throw new Error("Nonce inválido");
  }

  const directivas = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${desarrollo ? " 'unsafe-eval'" : ""}`,
    desarrollo
      ? "style-src 'self' 'unsafe-inline'"
      : `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self'${desarrollo ? " ws:" : ""}`,
    "form-action 'self'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    ...(desarrollo ? [] : ["upgrade-insecure-requests"]),
  ];

  return directivas.join("; ");
}
