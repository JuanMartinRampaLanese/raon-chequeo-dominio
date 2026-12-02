# Chequeo de dominio y correo RAON

Escribí tu dominio y en segundos sabés si pueden mandar mails falsos a tu nombre.

> Estado: Fase 1 — motor, consultas pasivas y consola.

La herramienta revisa SPF, DKIM, DMARC, HTTPS, certificado, encabezados de seguridad y versiones
visibles del servidor. Las consultas de red están aisladas detrás de una interfaz inyectable y cada
conexión saliente aplica una guardia SSRF que valida y fija la IP de destino.

## Correr localmente

```bash
npm ci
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

## Uso responsable

Solo realiza consultas pasivas. No guarda dominios, IP ni resultados fuera de memoria. Los datos de
prueba usan exclusivamente dominios reservados `.example` y los tests no acceden a internet.

© 2026 RAON. Todos los derechos reservados. El código se publica para mostrar el trabajo; para
usarlo en tu negocio, contactanos.
