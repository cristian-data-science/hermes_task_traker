# Lista de verificación: adopción en un proyecto EXISTENTE

*(Molde replicable para proyectos con historia. Ejemplo de referencia: TransApp.
Regla central: NO es una reorganización grande-bang. Es adoptar el ciclo desde la
próxima funcionalidad y dejar que la estructura nueva crezca por uso.)*

## Principio rector

> No migramos todo: **adoptamos el sistema hacia adelante** (forward-only).
> Lo que existe se respeta y se archiva; lo nuevo nace con el modelo.

## Fase 0 — Decisión conjunta

- [ ] Leer la guía y esta lista juntos (Cristian + Fernando)
- [ ] Acordar dueños de módulos y zona compartida (se formaliza en Fase 2)
- [ ] Definir la funcionalidad piloto (pequeña, real, de un solo dueño)

## Fase 1 — Inventario del proyecto (acotado)

- [ ] Listar módulos/zonas principales del repo (carpetas con vida propia)
- [ ] Listar dónde vive hoy la documentación suelta (chats, docs planos, cabezas)
- [ ] Identificar los 3-5 flujos críticos que NO podemos romper
- [ ] Marcar deuda conocida (cosas frágiles que el PRD debería saber)

## Fase 2 — Estructura nueva (sin tocar código)

- [ ] Crear `docs/` con la estructura nueva (prds/, resumenes/, notas/, brain/)
- [ ] Mover documentación histórica a `docs/historico/` con `git mv` (un solo commit)
- [ ] Escribir `brain/convenciones.md` con los dueños acordados + definición de production-ready
- [ ] Copiar `REGLAS-AGENTE.md` a la raíz (`AGENTS.md`), agregando:
  - stack y comandos del proyecto (instalar, correr, probar, desplegar)
  - las zonas del código que hay que tratar con cuidado (migraciones, autenticación, pagos)
- [ ] Vault en Obsidian apuntando a `docs/` y `.obsidian` comiteado (sin workspace/cache)
- [ ] Instalar la skill `datacef-flujo-trabajo` en el entorno Zcode de cada computador

## Fase 3 — Primer ciclo piloto (una funcionalidad real)

- [ ] Escribir el PRD de la funcionalidad piloto (con el template; puede ser corto)
- [ ] Implementar con el ciclo: rama → Zcode + casos de prueba → pull request + resumen → merge
- [ ] Revisar el pull request del compañero leyendo PRD + resumen (no línea por línea)

## Fase 4 — Retroalimentación y adopción

- [ ] Sesión de retroalimentación: ¿qué valió la pena? ¿qué estorbó? ¿qué template ajustar?
- [ ] Ajustar templates (los cambios se acuerdan en la conversación, no en solitario)
- [ ] Declarar el modelo adoptado: desde ahora, toda funcionalidad nueva nace con PRD

## Qué NO hacer en un proyecto existente

- No reescribir PRDs retroactivos de lo ya construido (solo si un módulo se va a tocar)
- No reorganizar carpetas de código "aprovechando" (eso es otro proyecto, con su PRD)
- No migrar la documentación vieja al formato nuevo: se archiva y punto
- No adoptar todo a la fuerza el día 1: el sistema se adopta funcionalidad a funcionalidad

## Señal de éxito (30 días)

Crear una funcionalidad nueva y que nadie tenga que preguntar dónde va el PRD, dónde va el
resumen, quién decide y qué significa "listo".
