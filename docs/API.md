# API de chequeo

`GET /api/chequeo?dominio=…&selector=…`

`dominio` admite un dominio, un mail o una URL. `selector` es opcional y admite hasta 63 caracteres entre letras, números, puntos y guiones. La respuesta JSON lleva `Cache-Control: no-store`. La API funciona desde servidor y no habilita CORS.

## Respuestas

| HTTP | Cuerpo                                     | Cuándo                                                                                                                          |
| ---- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| 200  | `Informe`                                  | Chequeo completado                                                                                                              |
| 400  | `{ error, mensaje }`                       | Entrada inválida. Códigos `vacio`, `muy_largo`, `caracteres_invalidos`, `es_ip`, `no_publico`, `es_sufijo` o `casilla_gratuita` |
| 404  | `{ error: "inexistente", mensaje }`        | No existe el dominio                                                                                                            |
| 429  | `{ error: "demasiados_pedidos", mensaje }` | Límite público alcanzado. `Retry-After` indica segundos de espera                                                               |
| 503  | `{ error: "no_se_pudo", mensaje }`         | No se pudo completar la revisión                                                                                                |

## Informe versión 1

```ts
type Estado = "bien" | "revisar" | "riesgo" | "sin_datos";
type IdControl =
  | "spf"
  | "dkim"
  | "dmarc"
  | "https"
  | "certificado"
  | "encabezados"
  | "servidor";
type Proveedor =
  | "google"
  | "microsoft"
  | "zoho"
  | "cloudflare"
  | "otro"
  | "ninguno"
  | "desconocido";

interface Hallazgo {
  id: IdControl;
  area: "correo" | "web";
  estado: Estado;
  codigo: string;
  titulo: string;
  resumen: string;
  queHacer?: string;
  detalle?: string;
  registroSugerido?: { tipo: "TXT"; nombre: string; valor: string };
  datos: Record<string, string | number | boolean | null>;
}

interface Informe {
  version: 1;
  dominio: string;
  dominioMostrado: string;
  fecha: string;
  correo: { proveedor: Proveedor; recibeCorreo: boolean; mx: string[] };
  web: { host: string | null; nota?: string };
  general: "bien" | "revisar" | "riesgo";
  hallazgos: Hallazgo[];
  prioridades: IdControl[];
  duracionMs: number;
}
```

`dominio` está normalizado a ASCII. `dominioMostrado` permite mostrar tildes y ñ. `fecha` viene en ISO 8601 y `prioridades` contiene hasta tres IDs en orden de atención. `web.host` vale `null` si el dominio no tiene web. Los controles web que no aplican pueden quedar fuera de `hallazgos`.

## Códigos por control

Cada sufijo de la tabla se lee con su prefijo. Por ejemplo, `spf` + `ausente` da `spf.ausente`. Usá `estado` y `codigo` en integraciones y reservá `resumen` para mostrarlo a una persona.

| Prefijo       | Sufijos                                                                                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `spf`         | `sin_datos`, `ausente`, `duplicado`, `permite_todo`, `demasiadas_consultas`, `include_roto`, `falta_proveedor`, `neutral`, `ptr`, `ok`                      |
| `dkim`        | `no_aplica`, `sin_datos`, `ok`, `clave_corta`, `revocada`, `no_encontrado`                                                                                  |
| `dmarc`       | `sin_datos`, `ausente`, `duplicado`, `mal_formado`, `solo_observa`, `pct_parcial`, `subdominios_sin_proteccion`, `reportes_a_ejemplo`, `sin_reportes`, `ok` |
| `https`       | `sin_datos`, `ausente`, `sin_redireccion`, `ok`                                                                                                             |
| `certificado` | `sin_datos`, `vencido`, `nombre`, `no_confiable`, `por_vencer`, `ok`                                                                                        |
| `encabezados` | `sin_datos`, `ok`, `faltan`                                                                                                                                 |
| `servidor`    | `sin_datos`, `php_sin_soporte`, `muestra_version`, `ok`                                                                                                     |

## Ejemplo de n8n

Configurá `CHEQUEO_API_KEY` en el entorno del servicio con un token aleatorio, por ejemplo en formato hexadecimal. En un nodo **HTTP Request**:

| Campo                       | Valor                                                                     |
| --------------------------- | ------------------------------------------------------------------------- |
| Method                      | `GET`                                                                     |
| URL                         | `https://chequeo.example/api/chequeo`                                     |
| Query Parameters            | `dominio` = `{{ $json.dominio }}`                                         |
| Authentication              | Credencial genérica **Header Auth**                                       |
| Encabezado en la credencial | Nombre `Authorization`, valor `Bearer <clave configurada en el servidor>` |

Reemplazá el origen de muestra por tu instancia y alimentá el nodo con dominios propios autorizados. Guardá la clave en la credencial de n8n. Un Bearer válido evita los límites públicos por IP y global. Las solicitudes sin clave válida siguen el flujo público, también cuando la variable de entorno está vacía. La caché, el máximo de tres revisiones simultáneas y el tiempo máximo de consulta se aplican en ambos casos.

Para comparar dos informes del mismo dominio, usá `compararInformes` de `lib/informe`. Devuelve cambios de estado, código, registro SPF o DMARC, vencimiento del certificado y aparición o desaparición de controles. Ignora las transiciones que involucran `sin_datos`.
