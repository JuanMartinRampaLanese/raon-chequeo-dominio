# Chequeo de dominio y correo RAON

Escribí tu dominio y en segundos sabés si pueden mandar mails falsos a tu nombre.

[![CI](https://github.com/JuanMartinRampaLanese/raon-chequeo-dominio/actions/workflows/ci.yml/badge.svg)](https://github.com/JuanMartinRampaLanese/raon-chequeo-dominio/actions/workflows/ci.yml)

![Recorrido por el chequeo: el inicio y el informe de ejemplo](docs/demo.gif)

## El problema

- Un mail falso puede llegar a tus clientes a nombre de tu empresa.
- Un certificado vencido o una conexión sin HTTPS puede afectar el acceso a tu web.
- La configuración pública suele estar repartida entre el correo, el DNS y el hosting. El informe reúne las señales y ordena lo que conviene revisar primero.

## Qué revisa

| Control     | Qué mira                                             | Por qué importa                                       |
| ----------- | ---------------------------------------------------- | ----------------------------------------------------- |
| SPF         | Qué servidores están autorizados a mandar correo     | Ayuda a reconocer remitentes legítimos                |
| DKIM        | Si el correo tiene una firma utilizable              | Permite verificar la firma del mensaje                |
| DMARC       | Qué hacer si fallan las verificaciones del remitente | Ayuda a frenar mails falsos                           |
| HTTPS       | Si la conexión es cifrada y HTTP redirige a HTTPS    | Protege los datos en tránsito                         |
| Certificado | Su validez, nombre y vencimiento                     | Permite al navegador verificar la identidad del sitio |
| Encabezados | Cinco protecciones de seguridad del navegador        | Ayudan a reducir la exposición a ciertos riesgos web  |
| Versiones   | Qué versiones del servidor se muestran públicamente  | Ayuda a detectar software visible sin soporte         |

## Probalo

- [Demo pública](https://raon-chequeo-dominio.vercel.app): escribí tu dominio y mirá el informe.
- [Informe de ejemplo](https://raon-chequeo-dominio.vercel.app/ejemplo), con datos inventados.

## Cómo funciona

```mermaid
flowchart LR
    A[Dominio] --> B[Normalizar]
    B --> C[Consultas de correo y web en paralelo]
    C --> D[Evaluadores puros]
    D --> E[Informe]
```

```mermaid
flowchart LR
    A[Resolver el host] --> B[Validar todas las IP]
    B -->|IP permitidas| C[Conectar a una IP validada]
    B -->|Alguna IP prohibida| D[Rechazar]
    C --> E{¿Hay redirección?}
    E -->|Sí| F[Validar esquema y puerto]
    F -->|Destino permitido| A
    F -->|Destino prohibido| D
    E -->|No| G[Usar los encabezados]
```

## Decisiones técnicas

- Los evaluadores puros se prueban con datos inventados y una fecha fija.
- El informe diferencia un dominio inexistente de una consulta que falló. Un control sin datos queda en gris.
- La guardia SSRF fija la IP validada y repite la validación en cada redirección.
- El servicio usa caché en memoria de diez minutos y funciona sin base de datos.
- Los códigos estables y `compararInformes` sirven de base para la vigilancia. La [documentación de la API](docs/API.md) incluye el contrato y el ejemplo de n8n.

## Uso responsable

La herramienta hace consultas pasivas de información pública. Dominios consultados, IP y resultados se manejan en memoria. Los resultados son orientativos y no reemplazan una auditoría. El diseño tiene en cuenta el marco uruguayo de protección de datos personales. [Ley 18.331](https://www.impo.com.uy/bases/leyes/18331-2008).

## Correr localmente y usar la consola

Usá Node.js 22 o posterior y ejecutá estos tres comandos en el repositorio.

```bash
npm ci
npm run dev
npm test
```

Abrí [el inicio local](http://localhost:3000/). Para usar la consola:

```bash
npm run chequear -- raon.uy
npm run chequear -- --archivo test-data/dominios/estudio-contable.example.json --ahora 2026-12-01T15:00:00Z
npm run chequear -- --lista dominios.txt --csv salida.csv
```

El modo archivo funciona sin red. También podés usar `--json` para obtener el informe estructurado o `--selector xyz` para revisar un selector DKIM adicional. El modo lista procesa un dominio por vez y exporta CSV UTF-8 con BOM y separador `;`.

### Deploy en Vercel

1. Importá el repositorio con Next.js y Node.js 22 o posterior. Los comandos son `npm ci` y `npm run build`.
2. Definí `NEXT_PUBLIC_WHATSAPP` con el número de RAON en formato internacional, solo con dígitos.
3. Definí `NEXT_PUBLIC_SITIO_URL` con el origen público completo. El valor alternativo es `https://${VERCEL_PROJECT_PRODUCTION_URL}` y luego `http://localhost:3000`.
4. Si usás la API desde vigilancia, configurá `CHEQUEO_API_KEY` como secreto del servidor y guardá la misma clave en las credenciales de n8n.
5. Verificá el inicio, `/ejemplo`, la impresión y la API usando un dominio propio autorizado.

Los límites en memoria se aplican por instancia. Para tráfico sostenido podés sumar un límite en Vercel Firewall si el plan lo permite. Si usás otro proxy, configurá el reemplazo de `x-real-ip` y `x-forwarded-for` para evitar valores enviados por el cliente.

## Roadmap

- Vigilancia mensual con seguimiento de cambios.
- Revisión de contraseñas filtradas y dominios parecidos.
- Vencimiento del dominio por RDAP y señales adicionales de DNS o correo.
- Versiones de WordPress y plugins, puntaje e historial con cuentas.

El alcance completo está en el [roadmap de la SPEC](SPEC.md#21-fuera-de-alcance-roadmap).

## Autor

**RAON** — Juan Martín Rampa Lanese (JuanMa).

[contacto@raon.uy](mailto:contacto@raon.uy) · [WhatsApp](https://wa.me/59891203644) · [LinkedIn](https://www.linkedin.com/in/juanmartinrampa)

## Licencia

© 2026 RAON. Todos los derechos reservados. El código se publica para mostrar el trabajo; para usarlo en tu negocio, contactanos.
