# Resumen post-implementación — Catch-up por pines y contraste del check

**PRD:** `docs/prds/cristian/ui/2026-12-23-catchup-por-pines.md`
**Fecha:** 2026-12-23 · **Deploy:** pendiente (Convex y Vercel) · **Rama:** `feat/cristian/catchup-por-pines`

## 1. Qué se implementó

- **Check de completado** con la tinta del tema en vez de blanco, en tarjeta,
  panel Hoy y checklist. El borde del botón vacío también se distingue.
- **Catch-up** con solo lo pineado: Completado y Abierto, con nota y fechas.
- **Terminar catch-up**: registra, limpia los pines y marca cada tarea con la
  fecha. Un clic, con "Deshacer" durante 10 segundos.
- **Ya estuvo**: fecha junto al pin de la tarjeta (14 días), en el modal, en la
  vista y en el aviso al pinear.

| Contraste check / verde | Antes | Ahora |
|---|---|---|
| Matrix | 1,33 | 13,71 |
| Terminal | 1,94 | 9,51 |
| Brutal | 2,72 | 6,89 |
| Papel | 6,29 | 5,96 |

## 2. Qué se quitó

Semanas, día ancla, cierre automático, congelado/hoy, métricas, compromisos,
notas de cierre, exclusiones e imprevistos en esta vista. Se eliminaron
`catchupConfig.ts`, `catchupLogic.ts` y `catchupSummary.ts`. Los datos guardados
no se borran y los cierres antiguos siguen en el historial.

## 3. Cómo

- La vista usa `tasks:list`, ya cargada; desaparece `getWeek`.
- Campo nuevo opcional `tasks.lastCatchupAt`. Sin migración.
- `catchups.snapshot` con `v: 2`.

## 4. Qué probar

1. Pinear dos tareas, una completada → aparecen en Catch-up en su bloque.
2. **Terminar catch-up** → vista vacía; el reloj muestra el registro.
3. **Deshacer** → vuelven los pines y las notas.
4. En el tablero, una tarea ya conversada muestra la fecha junto al pin.

## 5. Despliegue y deudas

- Requiere `npx convex deploy` además de Vercel, uno detrás del otro: sin el
  backend nuevo, "Terminar" y el historial fallan; con el backend nuevo, la
  vista Catch-up de una pestaña antigua falla hasta recargar.
- Las tareas de catch-ups anteriores a este cambio no tienen fecha: el aviso
  "ya estuvo" empieza a funcionar tras el primer "Terminar".
- La tabla `catchupExclusions` sale del esquema; sus filas quedan sin uso.
