# Plan de implementación: Fase 1

Fuente: `SPEC.md`, secciones 3 a 10, 13, 15, 17, 18 y 20.

## Objetivo

Construir solamente el motor, las consultas pasivas y la consola: proyecto base, dominio, red inyectable con guardia SSRF, evaluadores puros, armado de informes, textos, datos inventados y pruebas sin internet.

## Decisiones de arquitectura

- Los tipos compartidos viven en `lib/modelo.ts`; `lib/consultas/` es la única capa que importa módulos de red.
- Las consultas reciben una interfaz `Red`, reloj/señal y límites explícitos para que las pruebas sean determinísticas.
- Los fixtures `.example` se cargan directamente en modo archivo; nunca pasan por normalización ni disparan red.
- Los esperados se redactan a mano desde la tabla de la sección 17 y se comparan con una proyección estable del informe.
- La Fase 1 deja una app Next mínima compilable, sin implementar las pantallas, API ni servicio reservados para Fase 2.

## Orden de trabajo

1. Base del proyecto y calidad.
2. Modelo, normalización y textos.
3. Evaluadores puros e informe.
4. Red inyectable, SSRF y obtención de datos.
5. Fixtures, esperados manuales y pruebas.
6. Consola y CSV.
7. Documentación, checklist y verificación final.

## Riesgos y mitigaciones

| Riesgo                                   | Impacto | Mitigación                                                                          |
| ---------------------------------------- | ------- | ----------------------------------------------------------------------------------- |
| DNS rebinding o acceso a IP privada      | Alto    | Resolver, validar todas las IP y fijar la IP validada en cada conexión/redirección. |
| Confundir ausencia con error             | Alto    | Modelar siempre con `Resultado<T>` y probar ambos caminos.                          |
| Fixtures que repliquen la implementación | Medio   | Esperados mínimos escritos a mano por intención.                                    |
| Claves DKIM de prueba poco realistas     | Medio   | Generar material público fijo local y guardar solo datos inventados.                |
| Alcance de Fase 2                        | Medio   | Mantener app mínima y no crear servicio, API ni informe web.                        |

## Cierre

La fase cuenta como terminada solamente con los once ítems marcados, entrada en el registro y `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` exitosos.
