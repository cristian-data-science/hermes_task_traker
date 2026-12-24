# Resumen post-implementación — Renovación visual, de orden y de rendimiento

**PRD:** `docs/prds/cristian/ui/2026-12-23-renovacion-visual-y-rendimiento.md`
**Fecha:** 2026-12-23 · **Deploy:** pendiente · **Rama:** `feat/cristian/renovacion-visual`

## 1. Qué se implementó

- **Modal**: checklist justo debajo de las notas, también al crear. Dos
  columnas en escritorio: lo que se escribe y lo que se elige.
- **Tablero**: columnas con scroll propio, tarjetas sin datos repetidos, fechas
  legibles, Completado al final y por tandas de 15.
- **Lista**: rehecha; orden por estado, entrega o última actualización.
- **Panel Hoy**: títulos de dos líneas; plegado también recibe tarjetas; no
  depende de los filtros; en el teléfono parte plegado, sobre el tablero.
- **Navegación**: menú único, barra inferior en el teléfono, atajos de teclado
  y vista guardada en la URL.
- **Base**: opacidades y bordes que no se pintaban, `dark:` según el tema,
  contraste AA de los textos tenues y textos sin voseo.

## 2. Rendimiento (mismos datos simulados, CPU limitada 4x)

| Medida | Antes | Después |
|---|---|---|
| Primera tarjeta visible | 2.629 ms | 1.211 ms |
| JS inicial | 1.161 KB | 367 KB |
| CPU en reposo (Matrix) | 73,9 % | 32,1 % |
| Una tecla en el buscador | 396 ms | 26 ms |
| Actualización del servidor | 165 ms | 8 ms |
| Nodos en el DOM | 11.867 | 2.242 |

La tecla mide la respuesta del campo; el tablero se filtra a continuación, en
segundo plano. En el build de producción, el archivo inicial pasó de 1.248,6 a
434,6 KB (367,7 a 134,3 KB con gzip).

## 3. Cómo se hizo

- Vistas, modales y gráficos con `lazy`; `framer-motion` salió del arranque.
- `useStableDocs` conserva la identidad de las tareas que no cambiaron: con
  `memo`, una actualización repinta solo la tarjeta afectada.
- El checklist de una tarea nueva es un borrador local. Tras `tasks.create` se
  guarda en serie con `subtasks.create`, que numera según lo existente. Si
  falla un paso, la tarea queda creada y el aviso dice cuáles faltaron.
- Sin cambios en Convex.

## 4. Qué probar

1. Nueva tarea: título, tres pasos con Enter, uno sin Enter, `Ctrl+Enter`. La
   tarjeta debe mostrar 0/4.
2. Cerrar el modal a medias y reabrirlo: el borrador sigue. "Vaciar" lo borra.
3. Arrastrar entre columnas y al panel Hoy, abierto y plegado.
4. Lista ordenada por fecha de entrega: vencidas arriba.
5. En el teléfono: tablero visible al abrir y barra inferior.

## 5. Efectos secundarios y deudas

- `desktop-nochange.spec.ts` compara píxeles con el diseño anterior: hay que
  regenerar sus imágenes de referencia (`BASELINE=1`).
- Se ajustaron tres selectores e2e: dos ya no calzaban con cambios previos del
  modal y uno por el nuevo marcado de las columnas.
- `@tanstack/react-query` ya no se usa; sigue en `package.json`.
- No se probó contra ClickUp ni Convex reales, ni en un teléfono físico.
