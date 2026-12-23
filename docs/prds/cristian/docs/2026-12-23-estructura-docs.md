# PRD: adopción de la estructura `docs/` de la metodología DataCEF

| Campo | Valor |
|---|---|
| Fecha | 2026-12-23 |
| Dueño | Cristian |
| Módulo | docs (transversal: documentación y reglas del repo) |
| Estado | hecho (verificado con 182 chequeos; en PR, pendiente de revisión y merge) |
| Rama / PR | docs/cristian/estructura-docs · PR #PR-NUM |
| PRDs relacionados | [[prds/cristian/agente/2026-12-23-hooks-duplicados\|2026-12-23-hooks-duplicados]] (su resumen anotó la falta de estructura; llega con el PR #7) |

## 1. Problema

1. El repo usa la metodología DataCEF a medias: tiene `docs/prds/` (26 PRDs) y
   `docs/resumenes/` (22 resúmenes), pero le faltan la portada del vault
   (`00-INDICE.md`), el cerebro (`brain/`), los templates y las reglas de
   Obsidian en `.gitignore`.
2. Sin índice ni convenciones, cada sesión arranca sin saber qué está hecho, qué
   está en curso ni cuáles son las zonas delicadas, y los documentos se escriben
   imitando formatos a ojo.
3. `AGENTS.md` no trae el ciclo de trabajo, los comandos ni las zonas delicadas
   que pide el molde `REGLAS-AGENTE.md` del paquete metodológico.
4. Varios PRDs y su resumen comparten nombre de archivo, así que un wikilink
   corto `[[nombre]]` es ambiguo en Obsidian.

## 2. Para quién (persona concreta)

> **Cris**, que abre una sesión de ZCode en este repo y necesita que el agente
> encuentre solo el mapa del proyecto, las reglas y los templates, sin
> repetirlos en el prompt.

## 3. User journey (paso a paso)

1. El agente arranca una sesión, lee `AGENTS.md` y de ahí salta a
   `docs/00-INDICE.md` y `docs/brain/convenciones.md`.
2. Ve los PRDs activos, los hechos recientes y las decisiones, y sabe quién es
   dueño de cada módulo y qué zonas son delicadas.
3. Para una tarea nueva copia `templates/PRD.md`; al terminar,
   `templates/RESUMEN-POST-IMPLEMENTACION.md`.
4. Cris abre `docs/` como vault en Obsidian y navega los enlaces con ruta.

## 4. Alcance

Sigue el checklist oficial `CHECKLIST-ADOPCION-PROYECTO-EXISTENTE.md`, hacia
adelante y sin reorganizar código:

- `docs/00-INDICE.md` desde `INDICE-CEREBRO.md`: PRDs activos y hechos, hechos
  recientes, decisiones, flujos críticos, mapa del vault, deuda y pizarrón.
- `docs/brain/`: `convenciones.md` (dueños, nombres, comandos,
  production-ready), `decisiones.md` y `aprendizajes.md` con las primeras
  entradas, tomadas del arreglo de hooks y de esta adopción.
- `templates/`: los 12 templates oficiales del paquete `metodología_datacef`,
  copiados sin cambios.
- `docs/historico/`: se mueve con `git mv` la única documentación suelta
  congelada (`centro-patagonia-bi.md`). Ningún archivo la enlaza.
- `AGENTS.md`: se completan las secciones del molde `REGLAS-AGENTE.md` (ciclo,
  proyecto en 5 líneas, zonas delicadas, estilo, production-ready) y se
  conservan las reglas de idioma y contexto que ya tenía.
- `.gitignore`: workspace y caché de Obsidian.

Fuera de alcance: no se reescriben PRDs viejos, no se toca código y no se
renombran los resúmenes existentes (ver `brain/decisiones.md`). No se crea
`brain/runbooks.md` ni `notas/`: nacen con su primer contenido.

## 5. Diseño técnico (diagrama)

```
AGENTS.md ──► docs/00-INDICE.md ──► docs/brain/convenciones.md
                     │                     dueños · nombres · comandos · production-ready
                     ├──► prds/cristian/<módulo>/   (se escribe con templates/PRD.md)
                     ├──► resumenes/               (se escribe con templates/RESUMEN-…md)
                     ├──► brain/decisiones.md · brain/aprendizajes.md
                     └──► historico/               (solo lectura)
```

## 6. Casos de prueba (mínimo 10 — el agente los expandirá a 50)

1. Los 12 templates de `templates/` son idénticos byte a byte a los del paquete
   oficial.
2. Todo wikilink de `00-INDICE.md`, `brain/` y de este PRD apunta a un archivo
   que existe en `docs/`, o a un título que existe en el archivo destino. Los
   dos enlaces al PR #7 quedan marcados como pendientes de ese PR.
3. Todo PRD de `docs/prds/` aparece en `00-INDICE.md`; todo resumen de
   `docs/resumenes/` también.
4. Los PRDs marcados como activos son exactamente los que no dicen «hecho»,
   más los dos que están en PR.
5. Los comandos de `brain/convenciones.md` existen en `package.json` o en
   `README.md`; el único que no está en `master` se dice explícitamente.
6. `AGENTS.md` tiene las cinco secciones del molde y conserva la regla de
   idioma.
7. `git check-ignore` ignora `docs/.obsidian/workspace.json`,
   `workspace-mobile.json` y `cache/`, y no ignora `docs/.obsidian/app.json`.
8. `git diff -M` registra `centro-patagonia-bi.md` como renombre 100 % a
   `docs/historico/`.
9. El cambio solo toca `docs/`, `templates/`, `AGENTS.md` y `.gitignore`.
10. Los documentos nuevos no usan voseo (regla de `AGENTS.md`).

## 7. Criterios de aceptación (definition of done)

- [x] El kit de verificación pasa completo (182 chequeos).
- [x] `git diff --stat master` solo incluye `docs/`, `templates/`, `AGENTS.md`
  y `.gitignore`.
- [ ] Cris abre `docs/` como vault en Obsidian y los enlaces navegan (paso
  manual).

## 8. Riesgos y preguntas abiertas

- **Nombres de resúmenes:** el paquete pide `AAAA-MM-DD-pr<N>-<slug>.md`; este
  repo usa `AAAA-MM-DD-<slug>.md` en sus 22 resúmenes, y por eso varios
  coinciden con el nombre de su PRD. Queda abierto si los nuevos usan el
  formato oficial.
- **Dueño único:** hoy solo Cristian tiene PRDs en el repo. Si Fernando entra,
  hay que acordar dueños y zona compartida (Fase 0 del checklist).
- **Enlaces al PR #7:** dos wikilinks del índice apuntan a archivos que llegan
  con ese PR. Si se rechaza, hay que quitarlos.
- **Formatos conviviendo:** los 26 PRDs anteriores no tienen la fila «Rama / PR»
  ni todas las secciones del molde oficial. No se reescriben (regla del
  checklist).
