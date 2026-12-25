# PRD: Tablero liviano — leer solo las tareas que se usan

| Campo | Valor |
|---|---|
| Fecha | 2026-12-25 |
| Dueño | Cristian |
| Módulo | Convex (tareas, sub-tareas) y tablero |
| Estado | implementado en rama, sin desplegar |

## 1. Problema

`tasks:list` era el 77 % del consumo en octubre y crecía con la tabla: de 124
a 181 KB por llamada. Se ejecuta en cada apertura y reconexión, y lee todo:
borradas y completadas de hace meses incluidas. Además:

- `subtasks:allCounts` lee todas las sub-tareas en cada carga.
- Crear, completar, mover o recibir un correo renumeraba columnas completas.
  Completar una tarea reescribía todas las completadas.
- Ese renumerado cambiaba `updatedAt` de tareas que nadie tocó, así que el
  orden "recientes" de la Lista no era real.

## 2. Solución

- **`tasks.board({ since })`**: abiertas, completadas de los últimos 30 días y
  pineadas para el catch-up aunque sean antiguas. No lee borradas.
- **`tasks.completedBefore({ before })`**: el resto de las completadas. Se pide
  al buscar, filtrar por Completado, abrir Calendario o las métricas de Hoy, si
  el último catch-up es anterior al corte, o con "Ver anteriores".
- **`tasks.getMany`**: tareas puntuales. Lo usa el panel Hoy cuando el día
  apunta a una completada antigua.
- **`subtasks.countsFor`**: conteos solo de las tareas cargadas.
- **Orden**: `order` solo se compara; puede ser negativo o fraccionario. Mover
  o insertar escribe una fila (`convex/order.ts`).

La pantalla avisa lo que falta: "67 en 30 días" y "Ver anteriores a 30 días" en
la columna Completado y en la Lista, y "108 en 30 días" en la cabecera.

## 3. Medición

Convex simulado que ejecuta las funciones reales, con 41 abiertas, 266
completadas y 41 borradas. Documentos leídos, KB leídos y filas escritas.

| Operación | Antes | Después |
|---|---|---|
| Tareas al cargar | 348 docs · 234 KB | 113 docs · 76 KB |
| Conteos al cargar | 529 docs · 94 KB | 172 docs · 30 KB |
| Completar | 324 docs · 217 KB · 281 filas | 5 docs · 1,8 KB · 2 filas |
| Crear | 32 docs · 17 KB · 15 filas | 2 docs · 0,5 KB · 2 filas |
| Mover de columna | 47 docs · 28 KB · 28 filas | 15 docs · 11 KB · 2 filas |
| Correo entrante | 31 docs · 16 KB · 17 filas | 1 doc · 0,2 KB · 4 filas |

Son datos ficticios: sirve la proporción, no el valor absoluto.

## 4. Despliegue

1. **Convex primero** (`npx convex deploy`): crea tres índices y agrega las
   consultas. `tasks.list` y `subtasks.allCounts` siguen existiendo, así que la
   app actual y el puente no se enteran.
2. **Vercel después.** Al revés, la app nueva pediría una consulta que no existe
   y no cargaría.

No hay migración de datos. Para volver atrás basta con la versión anterior de
la app. Si se devuelve también Convex, los `order` negativos o fraccionarios
siguen siendo válidos: el código anterior renumera la columna al moverla.

## 5. Control posterior

Tres días y una semana después del despliegue:

```bash
node scripts/convex-usage/extract-all.mjs <desde> <hasta>
node scripts/convex-usage/analyze.mjs
```

- `tasks:board` debería pesar cerca de un tercio de lo que pesaba `tasks:list`.
- `tasks:list` y `subtasks:allCounts` deberían tender a cero. Si no, queda una
  pestaña o un teléfono con la versión vieja.
- `tasks:completedBefore` debería tener pocas llamadas. Si domina, algo la está
  pidiendo de más.

## 6. Criterios de aceptación

- [x] El tablero no pide las anteriores al abrir.
- [x] Una búsqueda encuentra una completada antigua.
- [x] "Ver anteriores" completa el conteo en el tablero y en la Lista.
- [x] Completar, reabrir y arrastrar dejan la tarjeta donde corresponde.
- [x] Terminar y deshacer un catch-up funciona con una pineada antigua.
- [x] Hoy no muestra como eliminada una completada antigua.
- [x] Las 6 vistas abren sin errores de consola.
- [ ] Consumo real medido después del despliegue.

## 7. Riesgos

- `updatedAt` de una tarea en ejecución ya no se refresca cuando se mueve una
  vecina. El control de corridas huérfanas del puente queda más exacto: solo
  cuenta la actividad de la propia tarea.
- El corte de 30 días se fija al abrir la app. Una pestaña abierta varios días
  muestra algunas completadas de más, nunca de menos.
- Una pestaña con la app anterior compara la posición con `order`. Mientras no
  se recargue, en algún caso puntual un arrastre dentro de la misma columna
  puede no guardarse. No se pierden datos.
