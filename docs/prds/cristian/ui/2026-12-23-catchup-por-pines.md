# PRD: Catch-up por pines y contraste del check

| Campo | Valor |
|---|---|
| Fecha | 2026-12-23 |
| Dueño | Cristian |
| Módulo | UI + `convex/catchups.ts` (requiere desplegar Convex) |
| Estado | implementado, en rama y sin desplegar |

## 1. Problema

1. **Check de completado**: el check es blanco sobre un verde claro. Contraste
   1,33:1 en Matrix y 1,94:1 en Terminal (mínimo para un icono: 3:1).
2. **Catch-up**: la vista arma sola un resumen de toda la semana (métricas,
   completadas, abiertas, en espera, imprevistos, compromisos) y deja al final
   lo único que Cristian eligió: lo pineado. Además obliga a entender semanas,
   día ancla, cierres automáticos, semanas congeladas y compromisos.
3. No hay forma de saber si una tarea ya se conversó la semana anterior.

## 2. Flujo

Durante la semana Cristian pone pines → abre Catch-up y ve solo lo pineado,
completado y abierto → conversa → **Terminar catch-up** → los pines se limpian
y cada tarea recuerda la fecha.

## 3. Alcance

- La vista muestra las tareas pineadas en dos bloques: **Completado** y
  **Abierto**, con nota, proyecto y fechas. Desde la fila se completa, se abre
  o se quita el pin.
- **Terminar catch-up**: guarda lo conversado en el historial, limpia todos los
  pines y escribe `lastCatchupAt` en cada tarea. Un clic, con "Deshacer".
- **Ya estuvo**: el pin de la tarjeta muestra la fecha del último catch-up
  durante 14 días; el modal y la vista la muestran siempre.
- "Completadas sin pin": una línea plegada con lo completado de Patagonia desde
  el último catch-up, para pinear lo olvidado.
- El pin vale para cualquier área.
- Historial de solo lectura, incluidos los cierres del formato anterior.

### Se elimina

Semanas y navegación, día ancla, cierre automático, congelado/hoy, métricas,
frase ejecutiva, compromisos y arrastres, notas de cierre, exclusiones con X, e
imprevistos dentro del catch-up (siguen en el panel Hoy).

Los datos ya guardados en `catchups`, `catchupExclusions` y `settings` **no se
borran**.

### Fuera de alcance

ClickUp y `agent-bridge/`: el pin nunca viaja a ClickUp.

## 4. Decisiones

- La vista se arma con `tasks:list`, que la app ya tiene cargada. Deja de
  llamar a `getWeek`, que leía completas `tasks`, `subtasks` y `catchups`.
- `finish` no toca `updatedAt`: terminar un catch-up no es editar la tarea y no
  debe reordenar "recientes".
- Se reutiliza la tabla `catchups`. El `snapshot` nuevo lleva `v: 2`.
- Deshacer restaura nota, fecha del pin y `lastCatchupAt` previo. No pisa una
  tarea que se volvió a pinear ni una que pasó por un catch-up posterior.

## 5. Criterios de aceptación

- [x] Check ≥ 4,5:1 en los 4 temas, en tarjeta, panel Hoy y checklist.
- [x] Pinear en el tablero hace aparecer la tarea; despinear la quita.
- [x] Completar desde la vista mueve la fila de Abierto a Completado.
- [x] Terminar deja la vista vacía, los pines limpios y el registro en historial.
- [x] Deshacer deja todo como estaba, incluida la nota.
- [x] La tarjeta indica que la tarea ya estuvo antes de volver a pinearla.
- [x] Un historial con cierres del formato anterior abre sin errores.
- [x] Sin errores de consola; usable a 390 px.

Verificado con `finish`, `undoFinish` e `history` reales sobre una base en
memoria. No se probó contra Convex ni con los datos de producción.
