# PRD: Renovación visual, de orden y de rendimiento

| Campo | Valor |
|---|---|
| Fecha | 2026-12-23 |
| Dueño | Cristian |
| Módulo | UI (web y PWA). Sin cambios en Convex |
| Estado | implementado, en rama y sin desplegar |

## 1. Problema

La app creció por capas y hoy pesa y distrae más de lo que ayuda. Auditoría
con datos simulados (34 tareas activas, 220 completadas), CPU limitada 4x:

| Medida | Antes |
|---|---|
| JS inicial | 1.161 KB en un solo archivo |
| Primera tarjeta visible | 2.629 ms |
| CPU en reposo (tema Matrix) | 74 % |
| Una tecla en el buscador | 396 ms |
| Nodos en el DOM del tablero | 11.867 |

Fallas encontradas, en orden de impacto:

1. **La vista Lista está rota en escritorio**: la grilla tiene 4 columnas y
   cada fila 5 elementos. El título queda en 180 px y el estado cae a otra
   línea. Además mezcla estados (ordena por `order`, que es por columna).
2. **El tablero no se puede usar en el teléfono**: el panel Hoy ocupa 288 px
   de 390.
3. **El checklist no existe al crear una tarea**; al editar está al final.
4. **19 clases de opacidad sobre tokens (`bg-accent/10`…, 54 usos) nunca se
   generaron**: Tailwind no puede aplicar opacidad a `var(--x)`.
5. **`dark:` seguía al sistema operativo y no al tema** (texto índigo sobre
   negro en Matrix).
6. "Encuadre" se mostraba solo en escritorio, donde no hace nada, y estaba
   oculto en el teléfono, donde sí funciona.
7. Al cargar aparecía "Aún no hay tareas" antes de llegar los datos.
8. En pantallas táctiles, "completar" era invisible pero respondía al toque.
9. Los filtros se mostraban en vistas donde no filtran.
10. Los textos tenues no cumplían contraste AA en ningún tema (2,5 a 3,4).
11. La vista Lista mostraba las áreas ocultas.

## 2. Solución

- **Base**: tokens con opacidad real, `dark:` atado al tema, contraste AA.
- **Rendimiento**: vistas, modales y gráficos bajo demanda; tarjetas
  memorizadas; Completado por tandas; fondo Matrix más liviano.
- **Cabecera**: una fila de navegación y una de filtros con las opciones del
  tablero. Tema, ajustes y sesión en un menú. Barra inferior en el teléfono.
- **Tablero**: ocupa el alto de la pantalla, cada columna con su scroll y el
  encabezado siempre visible. Completado al final.
- **Tarjeta**: sin datos repetidos (estado, "Cris", "Local", 0 %). Fechas
  legibles con aviso de vencida. Progreso en el borde inferior.
- **Lista**: filas alineadas, ordenadas por estado, entrega o recientes.
- **Modal**: a la izquierda lo que se escribe (título, área, estado, notas y
  **checklist, también al crear**); a la derecha los datos (cuándo, quién,
  ClickUp). En el teléfono, una columna con el checklist tras las notas.
- **Atajos**: `/` buscar, `N` nueva tarea, `1` a `6` vistas, `Ctrl+Enter`
  guardar, `Esc` cerrar.

## 3. Fuera de alcance

- Backend, esquema y consumo de Convex.
- Rediseño interno de Catch-up, Insights y Agente (heredan la base).
- Nuevos temas.

## 4. Casos de prueba

1. Lista a 1280 y 1440 px: una línea por tarea, título legible.
2. Lista: urgentes primero; "Entrega" pone las vencidas arriba.
3. Teléfono 360 y 390 px: tablero visible, sin desborde horizontal.
4. Crear con 3 ítems de checklist: la tarea nace con los 3, en orden.
5. Ítem escrito sin pulsar Enter: también se guarda.
6. Si falla un ítem: la tarea queda creada y se avisa cuáles faltaron.
7. Cerrar sin guardar y reabrir: el borrador sigue, checklist incluido.
8. Arrastrar entre columnas, dentro de una columna y al panel Hoy.
9. Completado: muestra una tanda y "Ver más"; el contador es el total.
10. Cuatro temas: opacidades y contraste correctos.
11. Atajos inactivos mientras se escribe o hay un modal abierto.
12. Recargar conserva la vista.

## 5. Criterios de aceptación

- [x] Tipos y build sin errores.
- [x] Sin errores de consola en las 6 vistas.
- [x] Mejora medida en las 5 métricas de la sección 1.
- [x] Casos de prueba verificados en navegador.

Verificado contra un Convex simulado con datos ficticios, no contra producción.

## 6. Decisiones tomadas al implementar

- `cn()` descartaba el ancho de borde propio (`border-el`) cuando iba junto a
  un color. Se declararon los tamaños propios en `tailwind-merge`.
- Pegar una lista de varias líneas en el checklist crea un paso por línea.
- El modal ya no envía el progreso si no lo cambiaste: marcar el checklist lo
  recalcula en el servidor y guardar después lo pisaba con el valor viejo.
- El PRD del 2026-09-23 pedía área y estado antes del título. Se respetó el
  orden más reciente del modal: título primero, área y estado justo debajo.
