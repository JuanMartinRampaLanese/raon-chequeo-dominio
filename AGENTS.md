# AGENTS.md — Instrucciones para Codex

Proyecto: **Chequeo de dominio y correo RAON**. Es un repositorio **público** que funciona como portfolio, como herramienta de ventas y como base de la vigilancia mensual.
La especificación completa está en `SPEC.md`. Leela entera antes de tocar código.

## Cómo trabajar
- Implementá **solo la fase que pide la tarea**. No adelantes trabajo de otras fases.
- Si existe la carpeta `referencia/`, tiene el kit original en Python (`chequeo_correo.py`, `chequeo_web.py`, `comun.py`). Sirve para ver la idea; las reglas que valen son las de la SPEC, que las amplían.
- Si el repo ya tiene código de una versión anterior, no lo tires: comparalo con la SPEC, reutilizá lo que sirva y anotá en el registro qué cambiaste y por qué.
- Al terminar una fase tienen que pasar: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`.
- Marcá con `[x]` en `SPEC.md` los ítems terminados y escribí una entrada en «Registro de avances»: qué hiciste, qué decidiste y qué hay que probar a mano.
- Si algo es ambiguo, elegí la opción más simple y segura y anotala en el registro.

## Comandos
| Acción | Comando |
|---|---|
| Instalar | `npm ci` |
| Desarrollo | `npm run dev` |
| Lint | `npm run lint` |
| Tipos | `npm run typecheck` |
| Tests | `npm test` |
| Build | `npm run build` |
| Revisar un dominio | `npm run chequear -- raon.uy` |
| Revisar sin red | `npm run chequear -- --archivo test-data/dominios/estudio-contable.example.json --ahora 2026-12-01T15:00:00Z` |
| Revisar una lista | `npm run chequear -- --lista dominios.txt --csv salida.csv` |

## Idioma y estilo
- Interfaz, textos del informe, README, comentarios y commits en **español** (rioplatense, «vos»).
- Nombres del dominio en español: `hallazgo`, `informe`, `control`, `estado`, `consultas`.
- Commits con Conventional Commits en español: `feat: evaluador de DMARC`, `fix: guardia SSRF con IPv6 mapeada`.
- TypeScript en modo `strict`. Sin `any` salvo que esté justificado en un comentario.

## Reglas que no se negocian
1. **Repo público:** nunca commitear secretos, `.env`, dominios de clientes ni resultados de revisiones reales. En `test-data/`, en los tests y en las capturas solo van dominios `.example`.
2. **Solo chequeos pasivos** (sección 13 de la SPEC). Prohibido: escanear puertos, probar contraseñas, buscar subdominios, seguir enlaces, leer el cuerpo de la página, probar vulnerabilidades y probar selectores DKIM fuera de la lista fija.
3. **Guardia SSRF en toda conexión saliente** (sección 7): validar cada IP, conectar a la IP validada, validar cada redirección, solo puertos 80 y 443. Todo cambio en `lib/consultas/` lleva test.
4. `lib/consultas/` es **la única carpeta que toca la red**. Los evaluadores (`lib/evaluar/`) y el informe (`lib/informe/`) son **funciones puras**: reciben los datos crudos y `ahora` como parámetro, sin red y sin leer el reloj del sistema.
5. **Los tests nunca usan internet:** la red se inyecta y en los tests es falsa. Las pruebas contra dominios reales, si existen, van en `npm run test:red`, fuera del CI.
6. **«No existe» no es «no se pudo consultar».** Un timeout o un error del resolvedor da `sin_datos` (gris), nunca `riesgo`.
7. **No guardar** dominios consultados, IPs ni resultados fuera de la caché en memoria de 10 minutos. Logs sin dominio ni IP.
8. Textos para el dueño sin alarmismo y sin prometer «100 % seguro». El estado se muestra siempre con ícono **y** texto, nunca solo con color.
9. El esperado de cada caso de `test-data/esperado/` se escribe **a mano** según la intención del caso, nunca generándolo con el motor.
10. No usar `next/font/google` (necesita internet durante el build).
11. Validar con Zod toda entrada que llegue al servidor. Dependencias mínimas, mantenidas y conocidas (la SPEC ya nombra las que hacen falta: `tldts`, `ipaddr.js`, `zod`). Nada de paquetes de «escáneres de seguridad».
12. JavaScript en el navegador solo para «Copiar» e «Imprimir»: el formulario y el informe funcionan sin él.
