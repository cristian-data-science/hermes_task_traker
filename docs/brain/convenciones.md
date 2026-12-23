# Convenciones del proyecto: Hermes Task Tracker

*(Un solo archivo por proyecto. Es el "contrato" entre Cristian y Fernando: si algo no está
aquí, no es regla. Se actualiza por PR como cualquier archivo.)*

## Dueños de módulos

| Ruta / módulo | Dueño |
|---|---|
| `convex/` y `src/`: tareas, vistas, sub-tareas, fechas, autenticación, theming | Cristian |
| `correos`: ingesta por Power Automate, tarea automática, responder con el agente | Cristian |
| `clickup`: sincronización de ida y vuelta, jerarquía de destino | Cristian |
| `agente`: puente local (`agent-bridge/`), despacho, chat observable, modal de delegación | Cristian |
| `docs`: PRDs, resúmenes, cerebro y templates | Cristian |

Fernando todavía no tiene PRDs en este repo. Si entra, se acuerdan aquí sus
módulos y la zona compartida (Fase 0 de
`CHECKLIST-ADOPCION-PROYECTO-EXISTENTE.md`) antes de tocar código.

## Reglas de la zona compartida

1. `convex/schema.ts` y `convex/tasks.ts` los usan varios módulos (ClickUp,
   correos, agente, insights): un cambio ahí se avisa antes, con nota en
   `00-INDICE.md` o con PRD propio.
2. `src/components/TaskModal.tsx` concentra la tarea, sus sub-tareas, el destino
   en ClickUp y la delegación al agente: mismo aviso previo.
3. Este repo no usa migraciones SQL numeradas. El esquema vive en
   `convex/schema.ts` y se publica con `npx convex deploy`. Un cambio de
   esquema que afecte datos ya guardados va con PRD.
4. Si un módulo necesita datos de otro, el contrato (tabla, campos, función) se
   documenta aquí con un enlace a los PRDs correspondientes. Hoy no hay ninguno
   registrado.

## Nombres

- Ramas: `feat/<cristian>/<slug>`, `fix/<cristian>/<slug>` o
  `docs/<cristian>/<slug>` (así se nombran en este repo).
- PRDs: `AAAA-MM-DD-<slug>.md` en `docs/prds/<dueño>/<módulo>/`, con el molde
  `templates/PRD.md`.
- Resúmenes: hoy `AAAA-MM-DD-<slug>.md` en `docs/resumenes/` (22 archivos). El
  paquete pide `AAAA-MM-DD-pr<N>-<slug>.md`, que además evita que un resumen
  coincida con el nombre de su PRD. Ver
  [[brain/decisiones#2026-12-23 — Adoptar la estructura de documentación hacia adelante|la decisión abierta]].
- Commits: `<tipo>(<módulo>): <asunto> (PRD: AAAA-MM-DD-<slug>)`, con `tipo` en
  `feat`, `fix`, `perf`, `docs` o `chore`.
- Títulos de pull request: `<módulo>: <título corto> (PRD: AAAA-MM-DD-<slug>)`.
- Enlaces en el vault: con ruta (`[[resumenes/…]]`,
  `[[prds/cristian/<módulo>/…]]`), porque varios PRDs y su resumen comparten
  nombre de archivo.
- Tags en Obsidian: `#modulo/<nombre>` y `#estado/<borrador|en-curso|hecho>`.

## Stack y comandos base

- React + Vite + TypeScript y Tailwind (`src/`), Convex (`convex/`), puente
  local en Node (`agent-bridge/`), Playwright para E2E (`tests-e2e/`).
- Instalar: `npm install`
- Correr en local: `npx convex dev` en una terminal y `npm run dev` en otra
  (http://localhost:5173)
- Correr tests: `npx playwright test` (E2E). El puente tiene
  `npm run agent-bridge:test`, que llega a `master` con el PR #7.
- Build: `npm run build`
- Deploy: `npx convex deploy --cmd "npm run build"`; el frontend en Vercel
  (build `npm run build`, salida `dist/`). Detalle en `README.md`, sección
  «Deploy a producción».

## Definición de "production-ready" (igual para los dos)

- Sin errores en consola del navegador ni en logs del servidor
- Probado en navegador con datos reales, en los flujos del PRD. Si el cambio no
  tiene interfaz, el resumen lo dice.
- Casos de prueba del PRD pasando
- Resumen post-implementación escrito
