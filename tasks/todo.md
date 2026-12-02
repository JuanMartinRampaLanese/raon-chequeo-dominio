# Tareas — Fase 1

## 1. Base del proyecto

**Aceptación:** Next.js, TypeScript strict, Tailwind, ESLint, Prettier y Vitest configurados; app mínima compilable.

**Verificación:** lint, typecheck y build.

**Dependencias:** ninguna.

- [x] Implementar.

## 2. Metadatos y automatización

**Aceptación:** `.gitignore`, `.env.example`, `SECURITY.md`, README inicial y workflows de CI, gitleaks, CodeQL y Dependabot.

**Verificación:** inspección y lint de archivos del proyecto.

**Dependencias:** 1.

- [x] Implementar.

## 3. Modelo, dominio y textos

**Aceptación:** tipos estrictos, normalización completa, casillas gratuitas, plantillas y fechas es-UY.

**Verificación:** pruebas unitarias sin red.

**Dependencias:** 1.

- [x] Implementar.

## 4. Evaluadores de correo

**Aceptación:** proveedor, SPF, DKIM y DMARC respetan el orden de reglas y son puros.

**Verificación:** casos de la sección 17 y límites SPF/DKIM/DMARC.

**Dependencias:** 3.

- [x] Implementar.

## 5. Evaluadores web

**Aceptación:** HTTPS, certificado, encabezados y servidor respetan reglas y fecha inyectada.

**Verificación:** casos y límites de certificado/PHP.

**Dependencias:** 3.

- [x] Implementar.

## 6. Armado del informe

**Aceptación:** orden fijo, general, máximo tres prioridades y caso sin web determinísticos.

**Verificación:** pruebas de general, prioridades y todos sin datos.

**Dependencias:** 4 y 5.

- [x] Implementar.

## 7. Guardia SSRF y transporte

**Aceptación:** clasificación completa, IP fijada, puertos/esquemas permitidos, tres redirecciones y cuerpo no leído.

**Verificación:** matriz SSRF con red falsa y pruebas de redirección.

**Dependencias:** 3.

- [x] Implementar.

## 8. Obtención de datos

**Aceptación:** DNS, SPF recursivo, DMARC heredado, selectores DKIM y web corren mediante `Red` inyectada con tiempo máximo.

**Verificación:** pruebas sin internet de ciclos, límites, `www` y errores.

**Dependencias:** 7.

- [x] Implementar.

## 9. Fixtures y esperados manuales

**Aceptación:** 21 dominios `.example` y 21 esperados escritos a mano según la tabla.

**Verificación:** prueba parametrizada contra `armarInforme`.

**Dependencias:** 6.

- [x] Implementar.

## 10. Consola

**Aceptación:** dominio, `--json`, `--selector`, `--archivo`, `--ahora`, lista secuencial y CSV BOM/`;`.

**Verificación:** pruebas de argumentos, formato terminal y CSV.

**Dependencias:** 6, 8 y 9.

- [x] Implementar.

## 11. Documentación y cierre

**Aceptación:** README/registro actualizados y checklist de Fase 1 marcado solo donde corresponda.

**Verificación:** cuatro comandos finales exitosos y `git diff --check`.

**Dependencias:** 1 a 10.

- [x] Implementar.
