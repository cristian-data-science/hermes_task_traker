# Catch-up Specification

## Purpose

Lista de las tareas que Cristian eligió conversar en su reunión semanal. Se
arma con pines, muestra lo completado junto a lo abierto y se limpia al
terminar.

## Requirements

### Requirement: Pin "llevar al catch-up"
El sistema SHALL permitir pinear tareas de cualquier área desde la tarjeta, el
modal (con nota opcional) y la vista. El pin NUNCA viaja a ClickUp.

#### Scenario: Pinear durante la semana
- **WHEN** se pinea una tarea
- **THEN** aparece en la vista Catch-up aunque haya filtros activos

### Requirement: Vista de lo pineado
El sistema SHALL mostrar solo las tareas pineadas, en dos bloques: Completado y
Abierto. Las completadas de Patagonia sin pin desde el último catch-up SHALL
quedar en una línea plegada.

#### Scenario: Completar en la reunión
- **WHEN** se completa una tarea desde la vista
- **THEN** pasa de Abierto a Completado y conserva su pin

### Requirement: Terminar catch-up
El sistema SHALL, con un clic, registrar lo conversado, limpiar todos los pines
y notas y escribir `lastCatchupAt` en cada tarea, sin modificar `updatedAt`.
SHALL ofrecer deshacer.

#### Scenario: Semana siguiente limpia
- **WHEN** se termina el catch-up
- **THEN** no queda ningún pin y el registro está en el historial

#### Scenario: Deshacer
- **WHEN** se deshace
- **THEN** vuelven pines, notas y fechas, sin pisar un pin nuevo ni un catch-up
  posterior

### Requirement: Aviso "ya estuvo"
El sistema SHALL mostrar la fecha del último catch-up junto al pin de la tarjeta
durante 14 días, y siempre en el modal y en la vista.

#### Scenario: Volver a pinear
- **WHEN** se pinea una tarea que ya estuvo en un catch-up
- **THEN** se ve la fecha antes de pinearla y en el aviso de confirmación

### Requirement: Historial
El sistema SHALL listar en solo lectura los últimos 52 catch-ups, incluidos los
cierres semanales del formato anterior.

#### Scenario: Registro ilegible
- **WHEN** un registro está corrupto
- **THEN** los demás se siguen mostrando
