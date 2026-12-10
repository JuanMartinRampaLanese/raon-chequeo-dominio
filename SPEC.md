# SPEC — Chequeo de dominio y correo

> Producto de **RAON** (agencia de automatización, IA y ciberseguridad para pymes, Montevideo). Es el producto 1 de la línea de ciberseguridad y la base de la **vigilancia mensual** (producto 3).
> Este archivo es la fuente de verdad. Codex implementa una fase por tarea y marca los ítems al terminar.

---

## 1. Qué es

Una web donde escribís tu dominio (o tu mail) y en menos de 15 segundos ves, con un semáforo y en lenguaje simple:
- **Correo:** si alguien puede mandar mails falsos a tu nombre (SPF, DKIM y DMARC) y en qué proveedor está tu correo;
- **Web:** si usa HTTPS, si el certificado es válido y cuándo vence, si los encabezados de seguridad están puestos y si muestra versiones de software viejas;
- **Las 3 cosas que arreglaría ya**, con el registro listo para copiar cuando corresponde;
- un botón «Escribinos por WhatsApp» para pedir ayuda con los hallazgos.

Solo usa información pública: lo mismo que consulta cualquier servidor de correo al recibir un mail y lo que ve un navegador al abrir la página de inicio. No escanea puertos, no prueba contraseñas, no guarda nada.

## 2. Para qué lo usa RAON
- **Gancho de ventas:** «Escribí tu dominio y mirá». Se usa en reuniones, en la web y en mensajes de prospección (cada informe tiene su enlace: `/d/empresa.com.uy`).
- **Contacto:** al final del informe, «Te ayudamos a arreglar lo que salió.» invita a conversar con RAON por WhatsApp.
- **Prospección en lote:** la consola revisa una lista de dominios y genera un CSV para priorizar a quién escribirle.
- **Base de la vigilancia mensual:** el informe tiene códigos estables por control para que el producto 3 lo corra todos los días y avise solo cuando algo cambia (sección 16).
- Para quién: estudios contables, inmobiliarias y cualquier pyme con dominio propio. A quien usa Gmail o Hotmail se le explica qué le importa a él (sección 6).

## 3. Stack
- Next.js (versión estable actual, App Router) + TypeScript `strict`
- Tailwind CSS + shadcn/ui (solo los componentes que se usen)
- Zod, Vitest
- `tldts` (dominio registrable con la Public Suffix List: `empresa.com.uy`, no `com.uy`)
- `ipaddr.js` (clasificar IPs para la protección SSRF)
- Módulos de Node: `node:dns/promises`, `node:tls`, `node:http`, `node:https`, `node:crypto`. Las rutas que consultan usan `runtime = 'nodejs'` (no Edge).
- Sin base de datos, sin cookies, sin analítica.
- Vercel.

## 4. Estructura de carpetas

```
app/
  page.tsx                 inicio con el formulario
  d/page.tsx               recibe ?dominio=… y redirige a /d/<normalizado>
  d/[dominio]/page.tsx     informe (se arma en el servidor con streaming)
  ejemplo/page.tsx         informe de ejemplo, sin red
  api/chequeo/route.ts     API JSON
lib/
  dominio/                 normalizar, dominio organizacional, casillas gratuitas
  consultas/               lo único que toca la red: DNS, TLS, HTTP y la guardia SSRF
  evaluar/                 un evaluador puro por control
  informe/                 armar el informe, semáforo general, prioridades, comparar (Fase 3)
  textos/                  textos por código y por proveedor, fechas es-UY
  servicio/                obtenerInforme: caché, límite de pedidos y tiempo máximo
scripts/chequear.ts        consola
test-data/
  dominios/<nombre>.json   datos crudos inventados
  esperado/<nombre>.json   resultado esperado, escrito a mano
referencia/                (opcional) kit original en Python
docs/API.md                (Fase 3)
```

## 5. Modelo de datos (TypeScript)

```ts
type Estado = 'bien' | 'revisar' | 'riesgo' | 'sin_datos';
type Area = 'correo' | 'web';
type IdControl =
  | 'spf' | 'dkim' | 'dmarc'
  | 'https' | 'certificado' | 'encabezados' | 'servidor';
type Proveedor = 'google' | 'microsoft' | 'zoho' | 'cloudflare' | 'otro' | 'ninguno' | 'desconocido';

interface Hallazgo {
  id: IdControl;
  area: Area;
  estado: Estado;
  codigo: string;                  // motivo estable, ej. 'dmarc.pct_parcial'. La vigilancia compara por acá
  titulo: string;                  // "Protección contra mails falsos (DMARC)"
  resumen: string;                 // una línea para el dueño
  queHacer?: string;               // en lenguaje simple, según el proveedor
  detalle?: string;                // técnico, para quien lo arregla
  registroSugerido?: { tipo: 'TXT'; nombre: string; valor: string };
  datos: Record<string, string | number | boolean | null>; // valores crudos: registro, politica, pct, dias…
}

interface Informe {
  version: 1;
  dominio: string;                 // normalizado en ASCII (punycode)
  dominioMostrado: string;         // como lo escribió la persona, con tildes si las tiene
  fecha: string;                   // ISO 8601 con zona
  correo: { proveedor: Proveedor; recibeCorreo: boolean; mx: string[] };
  web: { host: string | null; nota?: string }; // host revisado (dominio o www), null si no hay web
  general: 'bien' | 'revisar' | 'riesgo';
  hallazgos: Hallazgo[];           // orden fijo: spf, dkim, dmarc, https, certificado, encabezados, servidor
  prioridades: IdControl[];        // máximo 3
  duracionMs: number;
}

// Lo que devuelven las consultas y reciben los evaluadores
type Resultado<T> = { ok: true; valor: T } | { ok: false; motivo: 'timeout' | 'error' };

interface DatosCrudos {
  dominio: string;
  organizacional: string;          // dominio registrable (tldts)
  mx: Resultado<{ prioridad: number; host: string }[]>;
  txtRaiz: Resultado<string[]>;                       // TXT del dominio (para SPF)
  txtIncluidos: Record<string, Resultado<string[]>>;  // TXT de cada include/redirect, recursivo
  dmarc: Resultado<string[]>;
  dmarcDe: string;                                    // nombre donde se buscó o encontró el DMARC
  dkim: Record<string, Resultado<string[]>>;          // por selector
  web: {
    host: string | null;                              // null si ni el dominio ni www tienen IP
    https: Resultado<RespuestaWeb> | null;
    http: Resultado<RespuestaWeb> | null;
    certificado: Resultado<Certificado> | null;
  };
}

interface RespuestaWeb {
  url: string;
  estado: number;
  redirecciones: string[];         // cadena de Location seguida (máximo 3)
  urlFinal: string;
  encabezados: Record<string, string>; // claves en minúscula
}

interface Certificado {
  valido: boolean;                 // cadena confiable y el nombre coincide
  error?: string;                  // código de Node: 'CERT_HAS_EXPIRED', 'ERR_TLS_CERT_ALTNAME_INVALID', …
  emisor: string;
  venceEl: string;                 // ISO
  nombres: string[];               // SAN
  protocolo: string;               // 'TLSv1.3'
}
```

Regla general: **«no existe» no es lo mismo que «no se pudo consultar»**. NXDOMAIN o sin respuesta (`ENOTFOUND`, `ENODATA`) = `ok: true` con lista vacía. Timeout, `SERVFAIL` o conexión rechazada al resolvedor = `ok: false`, y el control queda `sin_datos` (gris, «No pudimos revisarlo ahora»). Nunca se pinta de rojo algo que no se pudo consultar.

## 6. Entrada: normalizar el dominio (`lib/dominio/`)

`normalizar(texto)` devuelve `{ dominio, dominioMostrado, organizacional }` o un error tipado:
1. Recortar espacios. Si es un mail (`algo@dominio`), quedarse con el dominio. Si es una URL, quedarse con el host (sin esquema, ruta, puerto ni usuario).
2. Minúsculas, sacar el punto final y un `www.` inicial.
3. Tildes y ñ → punycode con `url.domainToASCII`. `dominioMostrado` conserva la forma con tildes.
4. Errores (`codigo` + mensaje para la persona):
   - `vacio`, `muy_largo` (más de 253 caracteres), `caracteres_invalidos`;
   - `es_ip` (IPv4 o IPv6): «Escribí un dominio, no una dirección IP»;
   - `no_publico`: `localhost`, una sola etiqueta, `.local`, `.internal`, `.lan`, `.home.arpa`, o un dominio que `tldts` no reconoce como ICANN;
   - `es_sufijo`: `com.uy`, `gub.uy` → «Eso es una terminación, escribí el dominio completo (por ejemplo, tuempresa.com.uy)»;
   - `casilla_gratuita`: el dominio organizacional es de correo gratuito: `gmail.com`, `googlemail.com`, `hotmail.com`, `hotmail.es`, `outlook.com`, `outlook.es`, `live.com`, `msn.com`, `yahoo.com`, `yahoo.es`, `yahoo.com.ar`, `icloud.com`, `me.com`, `proton.me`, `protonmail.com`, `adinet.com.uy`. Mensaje: «Usás una casilla gratuita, así que no hay un dominio tuyo para revisar. En tu caso lo que más importa es que la cuenta tenga verificación en dos pasos y saber quién tiene la contraseña.» + botón de WhatsApp.
5. Los subdominios se respetan (`ventas.empresa.com.uy`); `organizacional` sale de `tldts.getDomain`.
6. Antes de revisar, comprobar que el dominio existe: si la consulta NS del dominio organizacional da `ENOTFOUND` → error `inexistente` («Ese dominio no existe. Revisá cómo lo escribiste.»).

## 7. Consultas (`lib/consultas/`)

Es la única carpeta que toca la red. Expone una interfaz `Red` (resolvedor DNS, TLS y HTTP) que se inyecta: los tests usan una red falsa.

`obtenerDatos(dominio, opciones, red): Promise<DatosCrudos>`:
- **DNS:** `Resolver` de `node:dns/promises` con servidores `1.1.1.1` y `8.8.8.8`, `timeout` 3000 ms y 2 intentos. Correo y web corren **en paralelo**. Cada revisión crea su propio `RedNode` (y su propio `Resolver`): así, al abortar, `resolver.cancel()` corta solo las consultas de esa revisión.
- **MX** del dominio. MX nulo (`0 .`, RFC 7505) = no recibe correo.
- **SPF:** TXT del dominio; por cada `include:` y `redirect=` consultar su TXT, recursivo, con detección de ciclos y **tope de 12 consultas** (alcanza para saber que se pasó de 10).
- **DMARC:** TXT de `_dmarc.<dominio>`. Si no hay registro y el dominio es un subdominio, buscar en `_dmarc.<organizacional>` y anotarlo en `dmarcDe`.
- **DKIM:** TXT de `<selector>._domainkey.<dominio>` para esta lista fija, primero los del proveedor detectado: `google`, `selector1`, `selector2`, `default`, `k1`, `k2`, `k3`, `mail`, `dkim`, `s1`, `s2`, `smtp`, `zoho`, `zmail`, `resend`, `mandrill`, `cf2024-1` (Cloudflare Email Routing), `protonmail`, `protonmail2`, `protonmail3`. Para cloudflare, `cf2024-1` va primero. Más el selector que escriba la persona (opcional, validado: letras, números, guiones y puntos, hasta 63). Nada de probar selectores fuera de la lista.
- **Web:** resolver A/AAAA del dominio; si no tiene, de `www.<dominio>`. Si ninguno tiene IP → `web.host = null` y no se conecta a nada.
  - **TLS** a `host:443` con `servername = host` y `rejectUnauthorized: false` (para poder leer el certificado aunque sea inválido): tomar `authorized`, `authorizationError`, `getPeerCertificate()`, `tls.checkServerIdentity(host, cert)` y `getProtocol()`.
  - **HTTPS** `GET https://host/` y **HTTP** `GET http://host/`. La IP validada se fija con la opción `lookup`, que **tiene que respetar `opciones.all`**: desde Node 20 la conexión pide `all: true` y espera `[{ address, family }]`; si se devuelve `(ip, familia)`, todos los pedidos fallan con `ERR_INVALID_IP_ADDRESS`. Leer estado y encabezados y **cortar la conexión sin leer el cuerpo**. Redirecciones manuales, máximo 3, solo `http:` y `https:` en los puertos 80 y 443. `User-Agent: RAON-Chequeo/1.0 (+https://raon.uy)`.
  - Timeout de 6 s por conexión.
- **Tiempo máximo total:** 12 s (AbortController). Lo que no terminó queda `{ ok: false, motivo: 'timeout' }`. Vale **también para el DNS**: `obtenerDatos` envuelve cada consulta de la `Red` para que, si la señal se aborta, devuelva `timeout` sin esperarla (funciona igual con la red falsa de los tests), y `RedNode` llama a `resolver.cancel()` al abortar.

### Guardia SSRF (obligatoria en toda conexión TCP saliente)
La herramienta se conecta a hosts que escribe un desconocido, así que nadie debe poder usarla para llegar a la red interna del servidor:
1. Resolver A y AAAA con nuestro resolvedor y clasificar cada IP con `ipaddr.js`: solo se permite el rango `unicast` (IPv4 e IPv6). Se rechazan privadas, loopback, link-local (incluida `169.254.169.254`), CGNAT (`100.64.0.0/10`), multicast, reservadas, `0.0.0.0/8`, IPv4 mapeadas en IPv6, `fc00::/7` y `fe80::/10`.
2. Si **alguna** IP del host está prohibida, se rechaza el host entero.
3. Se conecta **a la IP ya validada** (opción `lookup` de `http`/`https` y `host: ip` + `servername` en TLS). Así no hay una segunda resolución que alguien pueda cambiar en el medio (DNS rebinding).
4. Cada redirección se valida igual que el primer pedido.
5. Solo puertos 80 y 443. Nunca se sigue una URL de otro esquema.

## 8. Controles y reglas (`lib/evaluar/`)

Cada evaluador es una función pura `(datos: DatosCrudos, ahora: Date) => Hallazgo`. Sin red, sin leer el reloj del sistema. Dentro de cada control se aplica **la primera regla que coincide**, en el orden escrito.

### Proveedor de correo (no es un control, va arriba del informe)
Por el host de los MX: `aspmx.l.google.com`, `*.aspmx.l.google.com`, `smtp.google.com`, `*.googlemail.com` → `google`; `*.mail.protection.outlook.com`, `*.mx.microsoft` → `microsoft`; `*.zoho.com`, `*.zoho.eu` → `zoho`; `*.mx.cloudflare.net` → `cloudflare` (solo reenvía); otro host → `otro`; sin MX o MX nulo → `ninguno` y `recibeCorreo = false`; **consulta MX fallida → `desconocido` y `recibeCorreo = true`**. Un timeout nunca permite suponer que el dominio no recibe correo: con `desconocido` no se sugiere `v=spf1 -all` ni `p=reject`, DKIM se evalúa normal y el informe dice «No pudimos consultar los servidores de correo».

### SPF
Registro = TXT del dominio que empieza con `v=spf1` seguido de espacio o fin (sin distinguir mayúsculas). Consultas = cantidad de `include`, `a`, `mx`, `ptr`, `exists` y `redirect` en todo el árbol (RFC 7208, límite 10).
1. Consulta fallida → `sin_datos`.
2. No hay → `riesgo` `spf.ausente`. Sugerido según proveedor: google `v=spf1 include:_spf.google.com ~all`; microsoft `v=spf1 include:spf.protection.outlook.com -all`; cloudflare `v=spf1 include:_spf.mx.cloudflare.net ~all`; no recibe correo `v=spf1 -all`; otro, zoho o desconocido: sin registro sugerido, «pedile a tu proveedor de correo el registro SPF».
3. Más de uno → `riesgo` `spf.duplicado` («Hay dos registros SPF y eso anula los dos»).
4. `+all` o `all` sin calificador → `riesgo` `spf.permite_todo`.
5. Más de 10 consultas → `riesgo` `spf.demasiadas_consultas` («Los servidores de correo lo descartan»).
6. Un `include` que no existe o no tiene SPF → `revisar` `spf.include_roto`.
7. Proveedor google o microsoft y su `include` no aparece en el árbol → `revisar` `spf.falta_proveedor`.
8. `?all`, o sin `all` y sin `redirect` → `revisar` `spf.neutral` («No le dice nada al servidor que recibe el mail»).
9. Usa `ptr` → `revisar` `spf.ptr` (obsoleto).
10. Termina en `~all` o `-all` → `bien` `spf.ok`.

`datos`: `registro`, `final`, `consultas`.

### DKIM
Registro válido = tiene `p=`. `p=` vacío = clave revocada. Largo de clave RSA: decodificar `p` en base64 como SPKI DER con `crypto.createPublicKey` y leer `asymmetricKeyDetails.modulusLength`. `k=ed25519` cuenta como clave fuerte.
1. No recibe correo → `bien` `dkim.no_aplica`.
2. Todas las consultas fallaron → `sin_datos`.
3. Al menos una clave válida de 2048 bits o más (o ed25519) → `bien` `dkim.ok`.
4. Solo claves de menos de 2048 → `revisar` `dkim.clave_corta`.
5. Solo claves revocadas → `revisar` `dkim.revocada`.
6. Ninguna encontrada → `revisar` `dkim.no_encontrado`: «No encontramos la firma DKIM en los nombres más comunes. Puede estar con otro nombre: confirmalo en el panel de tu correo.» (Nunca `riesgo`: puede existir con un selector que no probamos).

`datos`: `selectores` (los encontrados, separados por coma), `bits` (la clave más fuerte).

### DMARC
Registro = TXT que empieza con `v=DMARC1` (sin distinguir mayúsculas). Si se usó el del dominio organizacional, la política que aplica es `sp=` si existe; si no, `p=`. `pct` ausente = 100.
1. Consulta fallida → `sin_datos`.
2. No hay → `riesgo` `dmarc.ausente`: «Nada le indica a un servidor de correo que frene un mail falso enviado a nombre de {dominio}.» Sugerido: `_dmarc.{dominio}` TXT `v=DMARC1; p=none; rua=mailto:dmarc@{dominio}`, con la aclaración «creá esa casilla o poné una que ya tengas». Si no recibe correo: `v=DMARC1; p=reject;`.
3. Más de uno → `riesgo` `dmarc.duplicado`.
4. Mal formado (sin `p=` o con un valor que no es `none`, `quarantine` o `reject`) → `riesgo` `dmarc.mal_formado`.
5. Política `none` → `revisar` `dmarc.solo_observa`: «Tiene DMARC, pero solo observa: un mail falso a tu nombre igual puede llegar.» Qué hacer: revisar los reportes 2 a 4 semanas y pasar a `p=quarantine`.
6. `quarantine` o `reject` con `pct` menor a 100 → `revisar` `dmarc.pct_parcial` («Se aplica solo al {pct} % de los mails falsos»).
7. `p` exige y `sp=none` → `revisar` `dmarc.subdominios_sin_proteccion`.
8. `rua` o `ruf` apunta a un dominio de ejemplo (`example.com`, `example.org`, `example.net`, `yourdomain.com`, `tudominio.com`, `midominio.com`, `dominio.com`, `domain.com`, `ejemplo.com`) → `revisar` `dmarc.reportes_a_ejemplo`: «Los reportes van a una dirección de ejemplo que no es tuya: nadie se entera si intentan mandar mails falsos a tu nombre, y algunos de esos dominios tienen dueño.»
9. Exige al 100 % sin `rua` → `bien` `dmarc.sin_reportes` (con la nota de que conviene recibir los reportes).
10. Exige al 100 % → `bien` `dmarc.ok`.

`datos`: `registro`, `politica`, `pct`, `sp`, `rua`, `de` (dónde se encontró).

### HTTPS (solo si `web.host` no es null)
El pedido HTTPS usa `rejectUnauthorized: false` para poder leer los encabezados aunque el certificado sea inválido; la validez se juzga aparte, en el control Certificado.
1. HTTPS falló por timeout, o HTTPS y HTTP fallaron los dos → `sin_datos` («La web no respondió»).
2. HTTPS falló (conexión rechazada o error) y HTTP responde → `riesgo` `https.ausente` («La web no usa HTTPS: lo que se escribe en ella viaja sin cifrar»).
3. HTTP responde sin redirigir a `https:` → `revisar` `https.sin_redireccion`.
4. HTTP redirige a `https:` o el puerto 80 está cerrado → `bien` `https.ok`.

### Certificado (solo si HTTPS responde)
`dias` = días enteros entre `ahora` y `venceEl` (hacia abajo).
1. Consulta fallida → `sin_datos`.
2. `dias` < 0 o error `CERT_HAS_EXPIRED` → `riesgo` `certificado.vencido`.
3. El nombre no coincide → `riesgo` `certificado.nombre`.
4. Cadena no confiable o autofirmado → `riesgo` `certificado.no_confiable`.
5. `dias` ≤ 7 → `riesgo` `certificado.por_vencer`.
6. `dias` ≤ 20 → `revisar` `certificado.por_vencer`: «Con renovación automática se renueva unos 30 días antes; si faltan menos de 20, probablemente esa renovación falló.»
7. Si no → `bien` `certificado.ok` («Vence el dd/mm/aaaa»).

`datos`: `venceEl`, `dias`, `emisor`, `protocolo`.

### Encabezados de seguridad (un solo control con lista; nunca `riesgo`)
Solo si HTTPS responde, sobre la respuesta HTTPS final. Cinco ítems:
- **HSTS:** `strict-transport-security` con `max-age` ≥ 15552000 (180 días).
- **CSP:** `content-security-policy` presente.
- **nosniff:** `x-content-type-options: nosniff`.
- **Clickjacking:** `x-frame-options` `DENY` o `SAMEORIGIN`, o `frame-ancestors` en la CSP.
- **Referrer:** `referrer-policy` presente y distinto de `unsafe-url`.

Todos bien → `bien` `encabezados.ok`. Si falta alguno → `revisar` `encabezados.faltan`, con la lista de los que faltan y el texto exacto de cada encabezado para copiar. Si la web redirige a otro dominio registrable (por ejemplo, a un constructor de sitios; pasar de `dominio` a `www.dominio` no cuenta), `web.nota` lo dice y se evalúan los encabezados de ese sitio.
`datos`: un booleano por ítem (`hsts`, `csp`, `nosniff`, `clickjacking`, `referrer`).

### Servidor (versiones visibles)
Mira `server` y `x-powered-by` de la respuesta HTTPS final (o HTTP si no hay HTTPS).
1. Sin respuesta → `sin_datos`.
2. `PHP/x.y` con versión sin soporte de seguridad a la fecha `ahora` → `riesgo` `servidor.php_sin_soporte` («Tu web usa PHP {version}, que ya no recibe arreglos de seguridad»). Tabla en `lib/textos/versiones.ts` con el fin de soporte de cada versión: 7.4 → 2022-11-28, 8.0 → 2023-11-26, 8.1 → 2025-12-31, 8.2 → 2026-12-31, 8.3 → 2027-12-31, 8.4 → 2028-12-31, 8.5 → 2029-12-31. **Confirmá las fechas en php.net/supported-versions antes de publicar.** Una versión menor a 7.4 también es `riesgo`; una mayor a la última de la tabla se considera con soporte.
3. Algún encabezado muestra un número de versión (`/\d+\.\d+/`, por ejemplo `Apache/2.4.29`) → `revisar` `servidor.muestra_version`.
4. Si no → `bien` `servidor.ok`.

## 9. Informe (`lib/informe/`)
- `armarInforme(datos, entrada, ahora, duracionMs): Informe`, pura.
- Si `web.host` es null, no se incluyen los controles de web y `web.nota` = «Este dominio no tiene web; revisamos solo el correo».
- `general`: `riesgo` si hay algún `riesgo`; si no, `revisar` si hay algún `revisar`; si no, `bien`. `sin_datos` no cuenta. Si **todos** quedaron `sin_datos` → error `no_se_pudo` («No pudimos revisar el dominio ahora. Probá en unos minutos.»).
- `prioridades` («Las 3 cosas que arreglaría ya»): los hallazgos que no están `bien` ni `sin_datos`, primero los `riesgo`, y dentro de cada estado en este orden: `dmarc`, `spf`, `certificado`, `https`, `servidor`, `dkim`, `encabezados`. Máximo 3.
- Determinístico: misma entrada y mismo `ahora` → mismo informe (salvo `duracionMs`).

## 10. Textos (`lib/textos/`)
- Un archivo con todos los textos por `codigo`: `titulo`, `resumen`, `queHacer` (por proveedor cuando cambia) y plantilla de `detalle`. Variables con una sola pasada de reemplazo: `{dominio}`, `{pct}`, `{dias}`, `{fecha}`, `{version}`, `{faltan}`.
- Para el dueño: frases cortas, sin alarmismo, sin inglés salvo los nombres (SPF, DKIM, DMARC, HTTPS), sin prometer «100 % seguro» ni asustar con «te van a hackear». Rioplatense, con «vos».
- Títulos: SPF «Quién puede mandar mails con tu dominio (SPF)»; DKIM «Firma de tus mails (DKIM)»; DMARC «Protección contra mails falsos (DMARC)»; HTTPS «Conexión segura (HTTPS)»; Certificado «Certificado de la web»; Encabezados «Configuración de seguridad de la web»; Servidor «Versiones visibles del servidor».
- Qué hacer en DKIM según proveedor (las rutas de menú cambian: **verificalas antes de publicar**):
  - google: «Activá la firma en la consola de Google Workspace (Aplicaciones → Google Workspace → Gmail → Autenticar correo electrónico), publicá el registro que te da y tocá Iniciar autenticación.»
  - microsoft: «Activá DKIM en el portal de Microsoft Defender (Correo electrónico y colaboración → Políticas y reglas → Políticas de amenazas → DKIM) y creá los dos registros CNAME que te indica.»
  - otro: «Pedile a tu proveedor de correo o de hosting que active la firma DKIM y te pase el registro para publicar.»
- Frase del semáforo general: `riesgo` → «Hay {n} cosas para arreglar ya» (n = cantidad de `riesgo`; en singular si es 1); `revisar` → «Está bastante bien: hay {n} cosas para mejorar»; `bien` → «Está bien protegido».
- Nombres de proveedor para mostrar (consola y web, nunca el id crudo): google «Google Workspace», microsoft «Microsoft 365», zoho «Zoho Mail», cloudflare «Cloudflare (solo reenvía el correo)», otro «Otro proveedor», ninguno «No recibe correo», desconocido «No pudimos consultarlo».
- Fechas `dd/mm/aaaa` en `America/Montevideo`.
- Toda la redacción de esta sección se revisa con una persona antes de publicar (anotarlo en «Probar a mano»).

## 11. Pantallas
- `/` — Inicio. Título: «¿Pueden mandar mails falsos a nombre de tu empresa?». Un campo «Escribí tu dominio o tu mail» y el botón «Revisar mi dominio». Debajo: «Solo miramos información pública, la misma que consulta cualquier servidor de correo. No guardamos lo que escribís.» Enlace «Ver un ejemplo». Una lista corta de qué se revisa. El formulario es un `<form method="get" action="/d">` común: funciona sin JavaScript.
- `/d?dominio=…` — normaliza y redirige (307) a `/d/<dominio>`; si hay error, vuelve a `/` mostrando el mensaje y lo que escribió.
- `/d/[dominio]` — Informe. Se arma en el servidor con `<Suspense>`: aparece enseguida el esqueleto («Revisando el correo y la web de {dominio}…») y el informe llega por streaming. `dynamic = 'force-dynamic'`, `runtime = 'nodejs'`, `maxDuration = 30`. Contenido:
  1. Dominio, fecha y semáforo general con una frase («Hay 2 cosas para arreglar ya»).
  2. **Las 3 cosas que arreglaría ya.**
  3. Secciones Correo (con el proveedor: «Tu correo está en Google Workspace») y Web. Una tarjeta por control: estado con ícono **y texto** (Bien, Revisar, Riesgo, Sin datos), resumen, «Qué hacer» y «Detalle técnico» desplegables (`<details>`), y el registro sugerido con botón «Copiar».
  4. Recuadro con el título «¿Querés que lo dejemos bien?», el texto «Te ayudamos a arreglar lo que salió.» y el botón «Escribinos por WhatsApp». El enlace (`https://wa.me/${NEXT_PUBLIC_WHATSAPP}?text=…`) precarga «Hola, hice el chequeo de {dominio} en la web de RAON y quiero ayuda para arreglar lo que salió.», usando `dominioMostrado`.
  5. «Imprimir o guardar en PDF» (`window.print()`) y «Revisar otro dominio».
  6. Campo opcional «¿Conocés tu selector DKIM?» que vuelve a revisar con `?selector=`.
  - Encabezados de la página: `X-Robots-Tag: noindex`, `Cache-Control: no-store`.
- `/ejemplo` — El informe de `test-data/dominios/estudio-contable.example.json` con fecha fija, sin red, con la etiqueta «Ejemplo con datos inventados».
- Mensajes de error con el mismo diseño: dominio inválido, inexistente, casilla gratuita, demasiados pedidos («Hiciste muchas revisiones seguidas. Probá en unos minutos.») y no se pudo revisar.
- **Vista de impresión:** A4, sin botones ni formularios, con marca RAON, dominio, fecha, todos los desplegables abiertos y la línea «Revisión pasiva de información pública. No reemplaza una auditoría.»
- Imagen para compartir (Open Graph) **fija**, igual para todos los enlaces: nunca muestra el resultado de un dominio en la vista previa de WhatsApp. La dirección base del sitio (`metadataBase`) sale de `NEXT_PUBLIC_SITIO_URL`; si no está, de `https://${VERCEL_PROJECT_PRODUCTION_URL}`; si tampoco, `http://localhost:3000`. Nunca fija en el código: si el subdominio todavía no existe, la vista previa de WhatsApp queda rota.
- Ícono del sitio (`app/icon.svg`): una «R» en azul tinta sobre fondo claro.
- JavaScript en el navegador solo para «Copiar» e «Imprimir».

### Diseño
- Identidad RAON: azul tinta `#14213D` (texto y marca), azul de acción `#2347C5`, plateado `#C9CED6` (líneas y bordes), fondo `#F7F8FA`. Verde, ámbar, rojo ladrillo y gris **solo** para los estados.
- Si existe `public/logo-raon.png`, usarlo; si no, la palabra RAON.
- Fuentes del sistema (sin `next/font/google`), números tabulares en fechas y días.
- Elemento distintivo: la **tira del semáforo**, una barra horizontal con un segmento por control (en su color, con un **nombre corto visible**: SPF, DKIM, DMARC, HTTPS, Certificado, Encabezados, Versiones; nunca solo la inicial, porque DKIM y DMARC empiezan igual; en el celular puede ir en dos filas) arriba del informe. Lo demás, sobrio.
- Evitar el kit genérico: nada de grillas de tarjetas iguales con la misma sombra, gradientes decorativos ni etiquetas en MAYÚSCULAS. Botones con verbos concretos («Revisar mi dominio», «Copiar registro»).
- Responsive (390 px y 1440 px) y accesible: el estado nunca solo con color, foco visible, contraste AA.

## 12. API
`GET /api/chequeo?dominio=raon.uy[&selector=xyz]`
- Validación con Zod. Respuestas: `200` con el `Informe`; `400` `{ error, mensaje }` con el código de la sección 6 (`es_ip`, `casilla_gratuita`, …); `404` `{ error: 'inexistente', mensaje }`; `429` con `Retry-After`; `503` `{ error: 'no_se_pudo' }`.
- `Cache-Control: no-store`. Sin CORS (solo mismo origen; n8n llama desde el servidor y no lo necesita).
- La página `/d/[dominio]` y la API usan la misma función `obtenerInforme` de `lib/servicio/`.
- Fase 3: `Authorization: Bearer ${CHEQUEO_API_KEY}` saltea el límite público (para la vigilancia). Comparación en tiempo constante. Sin la variable, la opción no existe.

## 13. Seguridad de la herramienta
- **Guardia SSRF** de la sección 7 en toda conexión. Es lo más importante del repo.
- **Límite de pedidos** (`lib/servicio/`): 10 revisiones por IP cada 10 minutos y 60 por minuto en total, en memoria. IP: `x-real-ip` o el primer valor de `x-forwarded-for` (en Vercel los pone la plataforma; documentar que en otro hosting hay que revisarlo). Es por instancia: el README recomienda sumar una regla de límite en el firewall de Vercel si el plan lo permite.
- **Caché** en memoria por `dominio|selector`, 10 minutos, máximo 500 entradas. Un resultado en caché no cuenta para el límite.
- Máximo 3 revisiones simultáneas por instancia; la cuarta espera.
- **Privacidad:** no se guardan dominios, IPs ni resultados fuera de esa caché. Logs solo con duración y códigos de error, sin dominio ni IP.
- Encabezados propios: CSP con **nonce** por pedido, como en raon-web (`proxy.ts`): en producción `script-src` sin `'unsafe-inline'` ni `'unsafe-eval'` (y `style-src` con nonce si Next lo permite; si no, anotarlo en el registro). Además `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, HSTS y `poweredByHeader: false` (sin `X-Powered-By`). Una herramienta que revisa encabezados de seguridad tiene que pasar su propio chequeo.
- Lo que la herramienta **no hace nunca:** escanear puertos, probar contraseñas, buscar subdominios, seguir enlaces de la página, leer el cuerpo de la página, probar vulnerabilidades ni probar selectores DKIM fuera de la lista.
- `SECURITY.md`. CI con gitleaks y CodeQL; Dependabot semanal.

## 14. Modo ejemplo
- `/ejemplo` y `npm run chequear -- --archivo test-data/dominios/<nombre>.json` evalúan datos guardados, sin red. Sirven para mostrar la herramienta sin internet y para probar textos.
- Los dominios inventados usan la terminación reservada `.example` (RFC 2606): no existen ni pueden existir, así que nunca coinciden con una empresa real. `normalizar` los rechaza en el formulario.

## 15. Consola (`scripts/chequear.ts`)
- `npm run chequear -- raon.uy` → informe en la terminal con colores (respetar `NO_COLOR`), prioridades primero.
- `--json` → el `Informe` en JSON.
- `--selector xyz` → selector DKIM extra.
- `--archivo test-data/dominios/x.example.json [--ahora 2026-12-01T15:00:00Z]` → evalúa sin red.
- **Modo lista para prospectar:** `--lista dominios.txt --csv salida.csv`. Un dominio por línea (ignora vacías y las que empiezan con `#`), de a uno, con 1 segundo entre dominios. CSV en UTF-8 **con BOM** y separador `;` (así Excel en español lo abre con las tildes bien). Columnas: `dominio;general;proveedor;spf;dkim;dmarc;https;certificado_dias;prioridad_1;prioridad_2;prioridad_3;resumen_principal`. Un dominio con error queda en su fila con el código de error; la lista sigue.

## 16. Comparar informes (Fase 3, base de la vigilancia)
- `compararInformes(anterior, actual): Cambio[]`, pura.
  ```ts
  interface Cambio {
    id: IdControl;
    tipo: 'empeoro' | 'mejoro' | 'cambio';
    antes: { estado: Estado; codigo: string } | null;
    despues: { estado: Estado; codigo: string } | null;
    mensaje: string;               // «El DMARC pasó de proteger a solo observar»
  }
  ```
- Empeoró / mejoró = cambió el estado (orden `bien` < `revisar` < `riesgo`). Cambio = mismo estado pero otro `codigo`, o cambió el texto del registro SPF o DMARC, o el certificado se renovó (cambió `venceEl`).
- Pasar de o a `sin_datos` **no** es un cambio (un timeout no tiene que despertar a nadie).
- Contexto para venderla: desde el 15/03/2026 los certificados públicos duran como máximo 200 días, desde el 15/03/2027 100 días y desde el 15/03/2029, 47 días. Renovar más seguido = más chances de que una renovación falle sin que nadie se entere.
- `docs/API.md` con el contrato del `Informe` versión 1, los códigos de cada control y un ejemplo de llamada desde n8n (nodo HTTP Request con el encabezado `Authorization`).

## 17. Datos de prueba
En `test-data/`, todo inventado. Fecha de referencia: **martes 01/12/2026 12:00 en Montevideo** (`2026-12-01T15:00:00Z`).
`test-data/dominios/<nombre>.json` (datos crudos) y `test-data/esperado/<nombre>.json` (por cada control: `estado` y `codigo`; más `general` y `prioridades`). **El esperado se escribe a mano según la intención de cada caso, no generándolo con el motor.**

| # | Dominio | Qué tiene | Esperado |
|---|---|---|---|
| 1 | `todo-bien.example` | Google; SPF con el include de Google y `~all`; DKIM `google` 2048; DMARC `reject` con `rua` propio; HTTP→HTTPS; certificado a 120 días; los 5 encabezados | todo `bien`, general `bien`, sin prioridades |
| 2 | `estudio-contable.example` (el de `/ejemplo`) | Google; SPF con el include de Google y `~all`; sin DKIM; DMARC `p=none`; HTTP→HTTPS; certificado a 15 días; faltan CSP y HSTS; `Server: nginx` | dkim `revisar` `dkim.no_encontrado`; dmarc `revisar` `dmarc.solo_observa`; certificado `revisar`; encabezados `revisar`; resto `bien`; general `revisar`; prioridades `[dmarc, certificado, dkim]` |
| 3 | `sin-nada.example` | MX de un hosting; sin SPF, sin DMARC, sin DKIM; solo HTTP (443 cerrado) | spf, dmarc y https `riesgo`; sin controles de certificado ni encabezados; prioridades `[dmarc, spf, https]` |
| 4 | `spf-neutral.example` | Google; SPF con el include de Google y `?all`; sin DMARC | spf `revisar` `spf.neutral`; dmarc `riesgo` |
| 5 | `dmarc-pct.example` | `p=quarantine; pct=1` | dmarc `revisar` `dmarc.pct_parcial` |
| 6 | `dmarc-ejemplo.example` | `p=reject; rua=mailto:dmarc-reports@yourdomain.com` | dmarc `revisar` `dmarc.reportes_a_ejemplo` |
| 7 | `spf-doble.example` | dos registros SPF | spf `riesgo` `spf.duplicado` |
| 8 | `spf-largo.example` | includes anidados que suman 12 consultas | spf `riesgo` `spf.demasiadas_consultas` |
| 9 | `spf-todo.example` | `v=spf1 +all` | spf `riesgo` `spf.permite_todo` |
| 10 | `m365.example` | MX `*.mail.protection.outlook.com`; SPF `-all` con el include de Microsoft; DKIM `selector1` 2048; DMARC `p=quarantine; sp=none` | dmarc `revisar` `dmarc.subdominios_sin_proteccion` |
| 11 | `falta-include.example` | Google; SPF `v=spf1 include:otro.example ~all` | spf `revisar` `spf.falta_proveedor` |
| 12 | `dkim-corta.example` | DKIM de 1024 bits | dkim `revisar` `dkim.clave_corta` |
| 13 | `dkim-revocada.example` | DKIM con `p=` vacío | dkim `revisar` `dkim.revocada` |
| 14 | `sin-correo.example` | sin MX, sin SPF, sin DMARC | spf `riesgo` con sugerido `v=spf1 -all`; dmarc `riesgo` con sugerido `p=reject`; dkim `bien` `dkim.no_aplica`; proveedor `ninguno` |
| 15 | `cert-vencido.example` | certificado vencido hace 3 días | certificado `riesgo` `certificado.vencido` |
| 16 | `cert-nombre.example` | `ERR_TLS_CERT_ALTNAME_INVALID` | certificado `riesgo` `certificado.nombre` |
| 17 | `sin-redireccion.example` | HTTP responde 200 sin redirigir | https `revisar` `https.sin_redireccion` |
| 18 | `php-viejo.example` | `X-Powered-By: PHP/7.4.33`; sin encabezados | servidor `riesgo` `servidor.php_sin_soporte`; encabezados `revisar` |
| 19 | `sin-web.example` | correo bien; sin A ni AAAA | sin controles de web; `web.nota` |
| 20 | `timeout.example` | todo bien salvo el DMARC, que dio timeout | dmarc `sin_datos`; general `bien` |
| 21 | `cloudflare.example` | MX `*.mx.cloudflare.net`; SPF con `include:_spf.mx.cloudflare.net ~all` | proveedor `cloudflare`; spf `bien` |
| 22 | `mx-timeout.example` | la consulta MX dio timeout; sin SPF; DMARC `reject` al 100 %; sin DKIM | proveedor `desconocido`; spf `riesgo` `spf.ausente` **sin** registro sugerido; dkim `revisar` `dkim.no_encontrado` (no `no_aplica`) |

Tests extra (con red falsa, sin internet):
- Límites del certificado: 21/20 días, 8/7 días, 0/−1.
- Límite de PHP: 8.2 con soporte el 31/12/2026 y sin soporte el 01/01/2027.
- Límites de SPF: 10 consultas `bien`, 11 `riesgo`; ciclo de includes que no cuelga.
- DMARC heredado: `ventas.empresa-ficticia.com.uy` sin DMARC propio usa el de `empresa-ficticia.com.uy` y respeta `sp=`.
- Web: el dominio sin IP y `www` con IP → se revisa `www`.
- Guardia SSRF: rechaza `127.0.0.1`, `10.0.0.5`, `172.16.0.1`, `192.168.1.1`, `169.254.169.254`, `100.64.0.1`, `0.0.0.0`, `::1`, `fd00::1`, `fe80::1`, `::ffff:127.0.0.1`; un host con una IP pública y una privada; una redirección a `http://127.0.0.1/`; una redirección al puerto 8080; más de 3 redirecciones.
- Normalizar: `RAON.uy`, `https://www.raon.uy/contacto?x=1`, `contacto@raon.uy` y `raon.uy.` → `raon.uy`; `ñandú.com.uy` → punycode que empieza con `xn--` y `dominioMostrado` con la ñ; `192.168.0.1`, `localhost`, `algo.local`, `com.uy`, 254 caracteres y `juan@gmail.com` → su error.
- Límite de pedidos y caché con reloj falso.
- `RedNode` contra un servidor HTTP local en `127.0.0.1` (sin internet): `solicitar` con un host inventado y la IP fijada devuelve el estado y los encabezados. Si en el equipo hay `openssl`, lo mismo para `obtenerCertificado` con un certificado autofirmado generado al correr el test (nunca commitear una clave); si no hay, ese test se saltea.
- DNS colgado: una red falsa que nunca responde y `tiempoMaximoMs: 50` → `obtenerDatos` termina enseguida y los controles quedan `sin_datos`.

## 18. Calidad
- Tests de cada evaluador (todos los casos de la sección 17), de `normalizar`, de la guardia SSRF, de `armarInforme` (general y prioridades), de textos (una sola pasada, fechas es-UY) y del CSV (BOM, separador, tildes).
- **Los tests nunca usan internet.** Si se agregan pruebas contra dominios reales, van en `npm run test:red`, fuera del CI.
- GitHub Actions: `npm ci`, lint, typecheck, test y build en cada push y PR.

## 19. README (portfolio)
En español, con este orden:
1. Título + una línea: «Escribí tu dominio y en segundos sabés si pueden mandar mails falsos a tu nombre.»
2. Badge de CI.
3. GIF o captura (marcador `docs/demo.gif`).
4. **El problema** (3 viñetas) y **qué revisa** (los 7 controles en una tabla: qué es, por qué importa).
5. **Probalo:** enlace a la demo (marcador) y a `/ejemplo`.
6. **Cómo funciona:** diagrama Mermaid (dominio → normalizar → consultas en paralelo → evaluadores puros → informe) y otro de la guardia SSRF (resolver → validar IP → conectar a esa IP → validar cada redirección).
7. **Decisiones técnicas:** evaluadores puros con datos inventados, «no existe» distinto de «no se pudo consultar», guardia SSRF con IP fijada, sin base de datos, códigos estables para la vigilancia.
8. **Uso responsable:** solo consultas pasivas (sección 13), no guarda datos, resultados orientativos que no reemplazan una auditoría, Ley 18.331 de Uruguay como marco que el diseño tiene en cuenta (sin afirmar certificaciones).
9. **Correr localmente** en 3 comandos y **usar la consola** (incluido el modo lista).
10. Roadmap (sección 21).
11. Autor: **RAON** — Juan Martín Rampa Lanese (JuanMa), con marcadores para web, LinkedIn y contacto.
12. Licencia: «© 2026 RAON. Todos los derechos reservados. El código se publica para mostrar el trabajo; para usarlo en tu negocio, contactanos.» (sin archivo de licencia open source).

---

## 20. Fases

### Fase 1 — Motor, consultas y consola
- [x] Proyecto Next.js + TypeScript strict + Tailwind + shadcn/ui + Vitest + ESLint + Prettier
- [x] `.gitignore`, `.env.example` (`NEXT_PUBLIC_WHATSAPP=59800000000`), `SECURITY.md`, README inicial
- [x] CI (lint, typecheck, test, build), gitleaks, CodeQL y Dependabot
- [x] `lib/dominio`: normalizar, dominio organizacional y casillas gratuitas (sección 6)
- [x] `lib/consultas`: interfaz `Red`, resolvedor DNS, TLS, HTTP con redirecciones manuales y guardia SSRF (sección 7)
- [x] `lib/evaluar`: los 7 controles y el proveedor de correo (sección 8)
- [x] `lib/informe`: `armarInforme`, general y prioridades (sección 9)
- [x] `lib/textos`: textos por código y proveedor, tabla de versiones de PHP (sección 10)
- [x] `test-data/` con los 22 casos y sus esperados escritos a mano
- [x] Tests de la sección 17
- [x] Consola `npm run chequear` con `--json`, `--selector`, `--archivo` y modo lista con CSV (sección 15)

#### Correcciones de la revisión (2026-12-02)
- [x] `RedNode.solicitar`: la opción `lookup` respeta `opciones.all` (sección 7). Hoy todos los pedidos HTTP y HTTPS reales fallan con `ERR_INVALID_IP_ADDRESS` y la web siempre sale «sin datos». Test con servidor local (sección 17)
- [x] Proveedor `desconocido` cuando falla la consulta MX, con `recibeCorreo = true` (sección 8). Hoy un timeout del MX dice «no recibe correo», pone DKIM como «no aplica» y sugiere `v=spf1 -all`, que le cortaría el correo al cliente. Caso 22 `mx-timeout.example` con su esperado escrito a mano y el test de fixtures pasando de 21 a 22
- [x] El tiempo máximo de 12 s corta también el DNS: `RedNode` por revisión, `resolver.cancel()` al abortar y consultas envueltas en `obtenerDatos` (sección 7). Test de DNS colgado
- [x] Selectores DKIM `cf2024-1`, `protonmail`, `protonmail2` y `protonmail3`; `cf2024-1` primero para cloudflare (sección 7). Hoy `raon.uy` sale con DKIM «revisar» aunque tiene firma
- [x] `web.nota` de redirección solo si cambia el dominio registrable (sección 8)
- [x] SPF: detectar `all`, `?all` y `ptr` por token, no con `\b` sobre todo el registro (un include como `include:all.ejemplo.com` hoy cuenta como `all`)
- [x] Nombres de proveedor legibles en la consola (sección 10)

### Fase 2 — Web pública y API
- [x] `lib/servicio`: `obtenerInforme` con caché, límite de pedidos, máximo de revisiones simultáneas y tiempo máximo (sección 13)
- [x] `/` con formulario sin JavaScript y `/d` que normaliza y redirige
- [x] `/d/[dominio]` con streaming, tira del semáforo, prioridades, tarjetas, «Copiar», selector DKIM opcional y botón de WhatsApp
- [x] `/ejemplo` sin red
- [x] Pantallas de error
- [x] Vista de impresión A4
- [x] `GET /api/chequeo` (sección 12)
- [x] Encabezados de seguridad, `noindex` en los informes e imagen Open Graph fija
- [x] Diseño de la sección 11, revisado a 390 px y a 1440 px
- [x] Tests del servicio (caché, límite, simultáneas) y de la API (códigos de respuesta) con red falsa
- [x] Instrucciones de deploy en Vercel en el README

#### Correcciones de la revisión (2026-12-02)
- [x] CSP con nonce y sin `X-Powered-By` (sección 13). Test que verifique que en producción `script-src` no tiene `'unsafe-inline'`
- [x] Tira del semáforo con nombres cortos visibles en vez de iniciales (sección 11). Hoy se lee «S D D H C E V»
- [x] Casilla gratuita en el inicio: aviso informativo (no en rojo como error) con el botón «Consultar por WhatsApp» (sección 6)
- [x] `/d/[dominio]` con un dominio inválido muestra el error específico de `normalizar` (IP, casilla gratuita con WhatsApp, terminación, etc.) en vez del genérico
- [x] `metadataBase` desde variables de entorno (sección 11), sumada a `.env.example` y al README
- [x] El mensaje de WhatsApp usa `dominioMostrado` (con tildes), no el punycode
- [x] `app/icon.svg` (hoy `/favicon.ico` da 404) y ejemplo en el campo del dominio: `tuempresa.com.uy`

### Fase 3 — Base de la vigilancia y pulido de portfolio
- [x] `compararInformes` con tests (sección 16)
- [x] `CHEQUEO_API_KEY` en la API, con comparación en tiempo constante y test
- [x] `docs/API.md` con el contrato, los códigos y el ejemplo de n8n
- [x] README final completo (sección 19) con los diagramas Mermaid

## 21. Fuera de alcance (roadmap)
- Contraseñas filtradas del dominio (necesita un servicio pago; va en la vigilancia).
- Dominios parecidos registrados para engañar (va en la vigilancia, producto 3).
- Vencimiento del dominio (RDAP; los `.uy` no siempre responden).
- Listas negras de correo, DNSSEC, MTA-STS y BIMI.
- Versiones de WordPress y plugins.
- Puntaje numérico.
- Guardar el historial de revisiones con cuentas de usuario.

## 22. Registro de avances
<!-- Codex: agregá una entrada por fase. Formato:
### Fase N — AAAA-MM-DD
- Hecho: ...
- Decisiones: ...
- Probar a mano: ...
-->

### Fase 1 — 2026-12-02
- Hecho: armé el proyecto base con Next.js, TypeScript estricto, Tailwind, configuración de shadcn/ui, Vitest, ESLint y Prettier; agregué documentación y automatizaciones; implementé normalización, textos, proveedor, los siete evaluadores puros, armado del informe, red inyectable, DNS/TLS/HTTP, redirecciones manuales, guardia SSRF con IP fijada, los 21 casos `.example`, esperados manuales, consola y CSV. Los tests usan exclusivamente una red falsa.
- Decisiones: dejé la página inicial como un stub técnico para no adelantar la Fase 2; los tipos compartidos viven en `lib/modelo.ts`; el modo archivo evita deliberadamente la normalización de `.example`; fijé un máximo de 12 consultas SPF y tres redirecciones; el build usa webpack porque Turbopack no pudo iniciar su proceso de PostCSS en el entorno aislado de desarrollo.
- Probar a mano: ejecutar una consulta contra un dominio propio autorizado para validar DNS, TLS y HTTP reales; abrir el CSV del modo lista en Excel en español; revisar los textos con una persona; confirmar en Google y Microsoft las rutas de menú de DKIM y volver a verificar en php.net las fechas de soporte antes de publicar.

### Fase 1 — Correcciones de revisión — 2026-12-02
- Hecho: corregí el `lookup` de HTTP/HTTPS para Node 20 o posterior y lo probé contra un servidor local; agregué el proveedor `desconocido` y el caso 22 con esperado manual; hice abortables todas las operaciones de `Red`, cancelé el resolvedor DNS por revisión, agregué los selectores de Cloudflare y Proton, comparé dominios registrables en las redirecciones, tokenicé los mecanismos SPF y mostré nombres legibles de proveedor en la consola.
- Decisiones: cada dominio de la consola crea su propio `RedNode`; el límite total envuelve la interfaz completa para cortar también redes falsas que ignoren la señal; un MX fallido conserva `recibeCorreo = true` y nunca genera registros destructivos; el CSV mantiene los ids estables de proveedor y solo la presentación usa los nombres legibles. No adelanté trabajo de Fase 2.
- Probar a mano: ejecutar `npm run chequear -- raon.uy` con red para confirmar HTTP, HTTPS, certificado y que `cf2024-1` detecta DKIM; revisar que los nombres de proveedor sean adecuados para el público; repetir la prueba TLS local con un certificado autofirmado si el equipo tiene `openssl`.

### Fase 2 — 2026-12-02
- Hecho: agregué el servicio compartido con caché de 10 minutos y 500 entradas, límites por IP y global, cola de tres revisiones y corte a los 12 segundos; construí el inicio, la redirección normalizada, el informe por streaming, el ejemplo sin red, los errores, la API, la imagen Open Graph fija y los encabezados de seguridad. Implementé la interfaz completa con la paleta RAON y la tira del semáforo, acciones de copiar e imprimir, selector DKIM, WhatsApp y una salida A4 con todos los detalles. Sumé tests con red falsa para servicio y API, mostré `web.nota` en web y consola y documenté el deploy en Vercel. Revisé inicio, error e informe a 390 px y 1440 px, y la vista previa A4 en Brave.
- Decisiones: los aciertos de caché se resuelven antes de contar el pedido; caché, límites y concurrencia son por instancia y el README recomienda complementar el límite en Vercel Firewall; el ejemplo usa el fixture inventado y la fecha fija de la sección 17; la web usa fuentes del sistema y una imagen social sin datos del dominio; la impresión tiene una copia exclusiva para papel de cada detalle porque los navegadores no expanden de forma confiable un `<details>` cerrado. El handler inyectable de la API vive fuera de `route.ts` para respetar los exports admitidos por Next.js.
- Probar a mano: publicar una preview en Vercel y confirmar CSP, HSTS, `noindex`, `no-store`, la IP del proxy y el límite del firewall; configurar `NEXT_PUBLIC_WHATSAPP` y probar el enlace; revisar un dominio propio autorizado para validar el streaming y las consultas reales; probar «Copiar registro» y guardar el A4 como PDF en Chrome, Firefox y Safari; hacer una última revisión de todos los textos con una persona antes de publicar.

### Fase 2 — Correcciones de revisión — 2026-12-02
- Hecho: reemplacé la CSP fija por una política con nonce nuevo por pedido siguiendo el patrón de `raon-web`, eliminé `X-Powered-By` y sumé pruebas para la política de producción; cambié las iniciales del semáforo por los siete nombres visibles y su distribución móvil en dos filas; agregué el aviso informativo con WhatsApp para casillas gratuitas; hice que `/d/[dominio]` decodifique el segmento y muestre cada error específico de `normalizar`; configuré `metadataBase` por ambiente; usé `dominioMostrado` en WhatsApp; agregué el ícono SVG y el ejemplo `tuempresa.com.uy`. Documenté las variables y cubrí las correcciones con tests sin red. Revisé el build de producción a 1440 px y 390 px, sin desborde horizontal ni errores de consola.
- Decisiones: en producción tanto `script-src` como `style-src` usan el nonce; solo el desarrollo conserva `unsafe-eval` para React y `unsafe-inline` para los estilos de recarga de Next. La prioridad de la dirección pública es `NEXT_PUBLIC_SITIO_URL`, luego `VERCEL_PROJECT_PRODUCTION_URL` y por último localhost. El error de casilla gratuita mantiene completo el mensaje de `normalizar`, pero usa un título breve para no convertir toda la explicación en un encabezado enorme en el celular. No adelanté trabajo de Fase 3.
- Probar a mano: publicar una preview y confirmar que dos pedidos reciben nonces distintos, que no aparece `X-Powered-By` y que no hay violaciones CSP en la consola; configurar `NEXT_PUBLIC_SITIO_URL` y `NEXT_PUBLIC_WHATSAPP`, probar el enlace con un dominio internacionalizado y comprobar su vista previa; revisar el favicon y las pantallas en Chrome, Firefox y Safari; hacer la revisión humana final de todos los textos antes de publicar.

### Fase 2 — Ajustes de presentación — 2026-12-02
- Hecho: adapté el título de prioridades a cero, una, dos o tres acciones tanto en el informe como en la consola, con una única función compartida y tests para las cuatro cantidades; evité que «Revisar mi dominio» se parta en escritorio y dejé que el campo ceda el espacio disponible.
- Decisiones: cuando no hay prioridades, el informe no renderiza la sección ni una lista vacía y muestra solo «No encontramos nada urgente para arreglar»; la consola muestra la misma frase antes de los controles. El formulario mantiene su disposición vertical a 390 px.
- Probar a mano: revisar que el botón conserve una sola línea en navegadores de escritorio con zoom o texto ampliado y que a 390 px el campo y el botón sigan ocupando todo el ancho sin desborde.

### Fase 2 — Ajustes de textos técnicos — 2026-12-02
- Hecho: hice que `dkim.clave_corta` identifique el selector y la cantidad de bits en «Qué hacer», sin reutilizar la instrucción de activar DKIM; el detalle de `encabezados.faltan` ahora se arma solo con los encabezados ausentes y deja cada línea lista para copiar. Sumé tests para la clave de 1024 bits y para cada uno de los cinco encabezados.
- Decisiones: la recomendación mínima de CSP para copiar es `Content-Security-Policy: frame-ancestors 'none'`; los valores ya presentes no aparecen en el detalle. No cambié estados, códigos, prioridades ni datos técnicos.
- Probar a mano: abrir `dkim-corta.example` y un informe al que le falten algunos encabezados para revisar la redacción y confirmar que cada línea se puede copiar sin texto adicional.

### Fase 3 — 2026-12-02
- Hecho: implementé y probé `compararInformes` y la autorización opcional de la API para vigilancia. Documenté el contrato, los códigos y el ejemplo de n8n. Completé el README de portfolio con los dos diagramas Mermaid.
- Decisiones: comparo controles por ID y devuelvo un solo cambio por control. Los cambios de estado tienen prioridad. La aparición o desaparición de un control usa `null` y se informa como `cambio`. Ignoro las transiciones con `sin_datos`. La API compara resúmenes SHA-256 de longitud fija con `timingSafeEqual`. Una credencial ausente o incorrecta usa la cuota pública. La clave válida conserva el límite de concurrencia, la caché y el tiempo máximo. La demo, la captura y los enlaces de contacto quedan como marcadores de publicación.
- Probar a mano: en una preview privada, cargá una clave de prueba en el servidor y en la credencial de n8n. Ejecutá el nodo con un dominio propio y verificá que el Bearer válido siga funcionando con la cuota pública agotada. Probá una clave incorrecta y confirmá el `429` con `Retry-After`. Revisá en GitHub el badge y los diagramas. Completá los marcadores de publicación y revisá los textos con una persona antes de publicar.

### Contacto desde el informe — 2026-12-10
- Actualicé el recuadro del informe y el mensaje precargado para invitar a pedir ayuda con los hallazgos. Ajusté las secciones 1, 2 y 11 y la prueba del mensaje.
- La herramienta conserva el «Chequeo gratuito» y la orientación para casillas gratuitas. El mensaje de contacto sigue usando `dominioMostrado`.
- Para probar a mano, abrí `/ejemplo` y comprobá el recuadro y el texto que precarga WhatsApp.
