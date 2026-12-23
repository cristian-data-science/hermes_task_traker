# Resumen post-implementación: adopción de la estructura `docs/`

**PRD:** `docs/prds/cristian/docs/2026-12-23-estructura-docs.md` · **Rama:**
`docs/cristian/estructura-docs` · **PR:** #PR-NUM · **Fecha:** 2026-12-23 · **Deploy:** no
aplica (solo documentación y reglas; sin cambios de código)

## Qué se implementó

- **Portada del vault:** `docs/00-INDICE.md`, con el proyecto en pocas líneas,
  PRDs activos, los 24 resúmenes (incluidos los dos de hoy), los PRDs hechos,
  las decisiones, los flujos críticos, el mapa del vault, la deuda conocida y
  el pizarrón.
- **Cerebro:** `docs/brain/convenciones.md` (dueños, zona compartida, nombres,
  comandos y definición de production-ready), `docs/brain/decisiones.md` (3
  decisiones) y `docs/brain/aprendizajes.md` (4 aprendizajes).
- **Templates:** los 12 oficiales del paquete `metodología_datacef`, copiados
  sin cambios a `templates/`.
- **Histórico:** `centro-patagonia-bi.md` movido a `docs/historico/` con
  `git mv` (renombre del 100 %).
- **`AGENTS.md` completado** con el molde `REGLAS-AGENTE.md`: ciclo de trabajo,
  proyecto en 5 líneas, zonas delicadas, estilo de código y production-ready.
  La regla de idioma se conservó tal cual.
- **`.gitignore`:** workspace y caché de Obsidian.
- **PRD y este resumen** escritos con los templates oficiales.

## Cómo se implementó

- Se siguió `CHECKLIST-ADOPCION-PROYECTO-EXISTENTE.md`: Fase 1 (inventario) y
  Fase 2 (estructura), sin tocar código.
- El inventario salió del propio repo: `README.md` de la raíz, `package.json`,
  las carpetas `convex/` y `src/`, el título y el estado de los 27 PRDs y los
  commits recientes.
- Los enlaces del vault llevan ruta (`[[resumenes/…]]`) porque 16 PRDs
  comparten nombre de archivo con su resumen.
- La verificación fue un script de un solo uso (182 chequeos): templates
  idénticos, cada enlace, cobertura del índice, comandos, secciones de
  `AGENTS.md`, `.gitignore`, renombre y alcance del cambio.

## Por qué es la mejor forma (y qué alternativas se descartaron)

- **Hacia adelante, sin migrar:** es la regla del checklist para repos con
  historia. Se descartó reescribir los 26 PRDs anteriores o renombrar los 22
  resúmenes: es una reorganización grande y rompe enlaces ya compartidos.
- **Copiar los templates oficiales en vez de adaptarlos:** `vps_coolify` ya lo
  hace así, y permite verificarlos byte a byte. Se descartó escribir versiones
  propias del repo.
- **Documentar el convenio real cuando difiere del oficial:** `convenciones.md`
  dice cómo se nombra hoy (resúmenes sin `pr<N>`, ramas `fix/` y `docs/`) y
  deja la diferencia como decisión abierta. Se descartó imponer de golpe una
  regla que el repo no sigue.

## Verificación (evidencia)

| Chequeo | Resultado |
|---|---|
| Kit de verificación | **182 de 182** pasan |
| Templates idénticos al paquete oficial | 12 de 12 |
| Enlaces del vault que resuelven | 54 de 54; 2 más quedan pendientes del PR #7 |
| PRDs listados en el índice | 27 de 27 |
| Resúmenes listados en el índice | 23 de 23 |
| Renombre a `docs/historico/` | `R100` (similitud del 100 %) |
| Archivos del cambio fuera de `docs/`, `templates/`, `AGENTS.md` y `.gitignore` | 0 |

El kit no se commitea: es de un solo uso. Para repetirlo después de un merge
alcanza con revisar los enlaces nuevos del índice.

## Qué probar para confiar en el cambio

1. Abrir `docs/00-INDICE.md` en GitHub o en Obsidian y seguir un enlace de
   cada tabla.
2. En Obsidian, abrir `docs/` como vault y revisar que no queden enlaces sin
   resolver, salvo los dos del PR #7 hasta que se mergee.
3. `git check-ignore -v docs/.obsidian/workspace.json` devuelve la regla nueva.
4. En una sesión nueva de ZCode en este repo, preguntar «¿qué PRDs están
   activos y qué zonas son delicadas?». Debe responder desde `AGENTS.md` y
   `docs/00-INDICE.md` sin que se lo expliques.

## Efectos secundarios y deudas

- **`AGENTS.md` cambia y pesa más:** cada sesión de ZCode en este repo lee
  ahora el ciclo de trabajo, el proyecto y las zonas delicadas. Revisa que las
  zonas delicadas dichas sean las correctas.
- **`npm run agent-bridge:test` aparece citado** en `AGENTS.md` y en
  `convenciones.md`, pero solo existe después de mergear el PR #7. Si este PR
  se mergea primero, ese comando no existe por unas horas.
- **Dos enlaces dependen del PR #7.** Si ese PR se rechaza, hay que quitar sus
  dos entradas del índice.
- **Paso manual (Cris):** abrir `docs/` como vault en Obsidian. Si quieres
  compartir la configuración del vault, commitea `docs/.obsidian/` (el
  workspace y la caché ya quedan ignorados).
- **Deuda que queda anotada en el índice:** dos PRDs sin estado al día,
  resúmenes sin `pr<N>`, dos formatos de PRD conviviendo, el `README.md` en
  voseo y la Fase 0 del checklist (acuerdo de dueños) si Fernando entra.
- **No se creó `brain/runbooks.md` ni `notas/`:** nacen con su primer
  contenido, para no dejar archivos vacíos.

## Aprendizajes para el cerebro

Quedaron registrados en `docs/brain/aprendizajes.md` (4 entradas) y en
`docs/brain/decisiones.md` (3 entradas). El de esta adopción: un wikilink corto
es ambiguo cuando un PRD y su resumen se llaman igual, así que los enlaces del
vault llevan ruta.
