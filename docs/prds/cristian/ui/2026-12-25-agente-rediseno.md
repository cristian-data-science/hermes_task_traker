# PRD: Rediseño de la vista Agente

| Campo | Valor |
|---|---|
| Fecha | 2026-12-25 |
| Dueño | Cristian |
| Módulo | UI (vista Agente). Sin cambios en Convex ni en el puente |
| Estado | implementado, en rama y sin desplegar |

## 1. Problema

1. Lo que espera tu OK era la tercera columna; en el teléfono, la tercera sección.
2. Las columnas vacías ocupaban el mismo ancho que las llenas.
3. "Ver" se cortaba y "Aprobar plan" se partía en dos líneas.
4. En el teléfono, las columnas fijas del historial casi no dejaban ver el título.
5. Mientras cargaba, decía "Puente apagado" y mostraba ceros.
6. "Para revisión" y "Plan por aprobar" usaban un tono sin contraste AA.
7. "Aprobar" era un `span` dentro de otro botón y admitía doble envío.

## 2. Solución

- **Requiere tu OK** arriba, a todo el ancho y con botones propios por estado.
- **En ejecución, En cola y Hecho hoy** debajo, solo los que tienen tareas.
- **Tarjetas**: el estado se nombra solo donde el grupo no lo dice; carpeta por
  su nombre, con la ruta completa al pasar el mouse. El tono va en el ícono.
- **Historial**: dos líneas en el teléfono, tabla alineada en escritorio.
- **Configuración**: contrato y carpetas en una sección plegada con memoria. El
  registro de carpetas se consulta solo al abrirla.
- **Carga**: esqueleto y "Consultando el estado del puente…".

## 3. Fuera de alcance

Panel de corridas, contrato de los agentes, backend y puente.

## 4. Criterios de aceptación

- [x] Tipos y build sin errores.
- [x] Sin desborde horizontal a 390 px ni acciones recortadas.
- [x] Aprobar un resultado y un plan cambia el estado una sola vez.
- [x] Panel de corridas, paginación y carpetas funcionan.

Verificado en navegador contra un Convex simulado que ejecuta las funciones
reales, con datos ficticios. No se probó contra producción.
