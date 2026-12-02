import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "Chequeo de dominio y correo | RAON",
  description: "Chequeo pasivo de la configuración pública de un dominio.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-UY">
      <body>{children}</body>
    </html>
  );
}
