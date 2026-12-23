# REGLAS-AGENTE (molde para AGENTS.md)

*(Copiar a la raíz del repo como `AGENTS.md` y rellenar las secciones del proyecto.
Este archivo es la "constitución" que Zcode lee en cada sesión. La skill
`datacef-flujo-trabajo` (instalada en cada entorno Zcode) define el ciclo completo;
este archivo define lo específico del proyecto.)*

---

## Reglas de trabajo (el ciclo, no negociables)

1. **Nunca implementes nada sin un PRD.** Si no existe `docs/prds/<dueño>/<módulo>/AAAA-MM-DD-<slug>.md`
   para esta tarea, detente y ayúdame a escribirlo primero.
2. **Implementa con el prompt largo, no por partes:**
   - Implementa el PRD completo que te indico.
   - Invéntate al menos 50 casos de prueba a partir de los del PRD y pruébalos todos.
   - Abre el navegador y verifica la interfaz con tus propios ojos; si ves un error, arréglalo.
   - Solo puedes terminar cuando esté production-ready.
   - Al terminar, escribe `docs/resumenes/YYYY-MM-DD-pr<N>-<slug>.md` con: qué se implementó,
     cómo, y por qué es la mejor forma de hacerlo (incluye alternativas descartadas).
3. **Respeta la propiedad de los módulos** (ver `docs/brain/convenciones.md`): si la tarea
   toca el módulo del compañero, detente y pregúntame.
4. **Mantén el cerebro al día:** después de cada merge, actualiza `docs/00-INDICE.md`
   y propón entradas para `brain/decisiones.md` y `brain/aprendizajes.md`.

## El proyecto en 5 líneas

- Qué es: [...]
- Stack: [...]
- Cómo correr en local: `comando`
- Cómo correr tests: `comando`
- Cómo se despliega: `comando` o runbook

## Zonas delicadas (tratar con cuidado extra)

- [ej: migraciones de BD — nunca editar una ya aplicada]
- [ej: autenticación / pagos — cambiar solo con PRD revisado por ambos]
- [ej: la tabla X es fuente de reportes: no cambiar semántica de columnas]

## Estilo de código

- [convenciones cortas del proyecto: naming, estructura de carpetas, librerías preferidas]
- Prioriza claridad sobre ingenio; el que lee después puede ser el compañero o el agente.

## Definición de production-ready

- Sin errores en consola del navegador ni en logs del servidor
- Probado en navegador con datos reales en los flujos del PRD
- Casos de prueba del PRD pasando
- Resumen post-implementación escrito
