import type { Metadata, Viewport } from "next";

import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://chequeo.raon.uy"),
  title: "Chequeo de dominio y correo | RAON",
  description:
    "Revisá si la configuración pública de tu dominio ayuda a frenar mails falsos y protege tu web.",
  openGraph: {
    title: "Chequeo de dominio y correo | RAON",
    description:
      "Siete controles públicos, explicados en lenguaje claro y sin guardar tu dominio.",
    type: "website",
    images: [{ url: "/opengraph-image", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Chequeo de dominio y correo | RAON",
    description:
      "Siete controles públicos para entender la protección de tu correo y tu web.",
    images: ["/opengraph-image"],
  },
};

export const viewport: Viewport = {
  themeColor: "#f7f8fa",
  width: "device-width",
  initialScale: 1,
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
