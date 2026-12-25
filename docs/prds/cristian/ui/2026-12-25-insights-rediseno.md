# PRD: Insights, números correctos y lectura en capas

| Campo | Valor |
|---|---|
| Fecha | 2026-12-25 |
| Dueño | Cristian |
| Módulo | Insights (`InsightsView`, `lib/insights.ts`, `convex/insights.ts`) |
| Estado | implementado, en rama y sin desplegar |

## 1. Problema

Insights mostraba números equivocados y 12 bloques con el mismo peso.

| Falla | Efecto |
|---|---|
| El filtro de período ignoraba el inicio | Completadas, creadas, ciclo y "a tiempo" contaban todo el historial |
| Días de la semana corridos en uno | Lo del domingo aparecía como lunes |
| Éxito del agente contaba solo `hecho` | Las corridas buenas terminan en `para-revision`: el éxito salía muy bajo |
| `clickupDetached` no viajaba en el dataset | Desvinculadas siempre en 0 |
| Tipo "correo" no estaba en la lista | Esas tareas desaparecían de "Por tipo" |
| Horas del agente sin filtro de área | No coincidían con el resto al elegir un área |
| Imprevisto promovido a otra área | Figuraba como no resuelto al filtrar |
| Fecha de entrega con varias fechas | Usaba la primera; las tarjetas usan la última |
| Semanas sin datos | Se omitían y juntaban semanas lejanas |
| Días sin datos en la correlación | Se mostraban como 0 % |
| Carga | Decía "no hay tareas" |

## 2. Solución

- Cuatro indicadores (completadas, ciclo, a tiempo, imprevistos) comparados con
  el período anterior de igual largo.
- Flujo semanal y cinco secciones plegables. Cerradas muestran un resumen; el
  navegador recuerda cuáles están abiertas.
- Barras con el valor escrito en vez de donas y dispersión.
- Gráficos en HTML: la vista ya no usa `recharts`.

## 3. Decisiones

- El período anterior se pide con el mismo argumento `from`, más atrás. No cambia
  la API: el cliente anterior sigue funcionando con el backend nuevo y al revés.
- Si la historia no cubre el período anterior, se dice y no se compara.
- Las corridas se leen por `by_state` y rango, no con la tabla completa.
- Lo quitado del plan del día sigue contando como planeado (ver `hoy.listRange`).
- La duración de las corridas excluye las que quedaron en pregunta: se cierran
  cuando respondes y su tiempo incluye la espera.

## 4. Criterios de aceptación

- [x] Indicadores iguales a un cálculo independiente en 30, 90 y Todo.
- [x] Usable a 390 px sin desborde; cuatro temas.
- [x] Carga y vacío se distinguen.
- [x] Tipos y build sin errores.

Verificado contra un Convex simulado que ejecuta las funciones reales sobre datos
ficticios. No se probó con datos de producción.
