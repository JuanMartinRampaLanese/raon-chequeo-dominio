# Chequeo de dominio y correo RAON

Escribí tu dominio y en segundos sabés si pueden mandar mails falsos a tu nombre.

> Estado: Fase 2 — motor, consola, web pública y API.

La herramienta revisa SPF, DKIM, DMARC, HTTPS, certificado, encabezados de seguridad y versiones
visibles del servidor. Las consultas de red están aisladas detrás de una interfaz inyectable y cada
conexión saliente aplica una guardia SSRF que valida y fija la IP de destino.

## Correr localmente

```bash
npm ci
npm run dev
```

Abrí `http://localhost:3000`. También podés ejecutar el chequeo completo sin red con los datos de
prueba:

```bash
npm test
npm run chequear -- --archivo test-data/dominios/estudio-contable.example.json --ahora 2026-12-01T15:00:00Z
```

Para consultar un dominio público:

```bash
npm run chequear -- raon.uy
```

El modo lista procesa un dominio por vez y escribe CSV UTF-8 con BOM y separador `;`:

```bash
npm run chequear -- --lista dominios.txt --csv salida.csv
```

## Deploy en Vercel

1. Importá el repositorio en Vercel y dejá que detecte Next.js.
2. Usá Node.js 22 o posterior. Los comandos por defecto son `npm ci` para instalar y
   `npm run build` para compilar.
3. Definí `NEXT_PUBLIC_WHATSAPP` con el número de WhatsApp de RAON en formato internacional, solo
   con dígitos y sin `+`, espacios ni guiones.
4. Definí `NEXT_PUBLIC_SITIO_URL` con el origen público completo, por ejemplo
   `https://chequeo.tusitio.uy`, para que las vistas previas usen la dirección correcta. Si no la
   definís, la aplicación usa `VERCEL_PROJECT_PRODUCTION_URL` que provee Vercel y, fuera de Vercel,
   `http://localhost:3000`. No hacen falta secretos para esta fase.
5. Publicá y verificá `/`, `/ejemplo`, `/api/chequeo?dominio=tu-dominio.example` y la impresión del
   informe.

La caché y los límites de pedidos viven en memoria, no en una base de datos. En Vercel se aplican
por instancia; para una publicación con tráfico sostenido conviene sumar un límite equivalente en
Vercel Firewall. La aplicación toma la IP de `x-real-ip` o del primer valor de `x-forwarded-for`.
Si la alojás detrás de otro proxy, asegurate de que ese proxy reemplace esos encabezados y no acepte
los que envía el cliente.

## Uso responsable

Solo realiza consultas pasivas. No guarda dominios, IP ni resultados fuera de memoria. Los datos de
prueba usan exclusivamente dominios reservados `.example` y los tests no acceden a internet.

© 2026 RAON. Todos los derechos reservados. El código se publica para mostrar el trabajo; para
usarlo en tu negocio, contactanos.
