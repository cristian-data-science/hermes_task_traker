# Hermes Task Tracker — Cerebro (00-ÍNDICE)

*(Portada del vault de Obsidian. Se abre siempre primero. Se actualiza en cada merge.
Regla de 3 líneas: PRDs activos arriba, recién hechos debajo, decisiones al final.
Los enlaces llevan ruta porque 16 PRDs comparten nombre de archivo con su resumen.)*

## El proyecto

App web de gestión de tareas: vistas Kanban y lista, sub-tareas, sincronización con
ClickUp, ingesta de correos de Outlook por Power Automate, insights de imprevistos y
delegación de tareas a agentes de código (ZCode y Claude Code) desde un puente local.
Stack y comandos en [[brain/convenciones|convenciones]]; puesta en marcha y deploy en el
`README.md` de la raíz.

## PRDs activos

| PRD | Módulo | Dueño | Estado |
|---|---|---|---|
| [[prds/cristian/docs/2026-12-23-estructura-docs\|2026-12-23-estructura-docs]] | docs | Cristian | en PR #8 (esta adopción) |
| [[prds/cristian/agente/2026-12-23-hooks-duplicados\|2026-12-23-hooks-duplicados]] | agente | Cristian | hecho; en el PR #7, pendiente de revisión y merge. Llega a `master` con ese PR |
| [[prds/cristian/agente/2026-09-22-contexto-colapsable-carpeta-nueva\|2026-09-22-contexto-colapsable-carpeta-nueva]] | agente | Cristian | el PRD dice «en desarrollo», pero su resumen existe desde el 2026-09-22: revisar y cerrar |
| [[prds/cristian/agente/2026-09-08-revision-contrato-agentes\|2026-09-08-revision-contrato-agentes]] | agente | Cristian | sin fila «Estado»: es un análisis con propuestas, no un cambio |

## Hechos recientes (últimos resúmenes)

### Diciembre 2026

- [[resumenes/2026-12-23-estructura-docs\|2026-12-23]] — adopción de la estructura de
  documentación: índice, cerebro y templates (este cambio).
- [[resumenes/2026-12-23-hooks-duplicados\|2026-12-23]] — instalador de hooks: sin
  duplicados en Windows, activa los hooks y no aborta sin config de ZCode (PR #7).

### Octubre 2026

- [[resumenes/2026-10-14-limpieza-burst-correos\|2026-10-14]] — filtro de 14 días en el
  webhook y limpieza de 63 tareas basura.
- [[resumenes/2026-10-06-recoverstuck-liviano\|2026-10-06]] — recoverStuck con una query
  liviana: baja el I/O diario de Convex.

### Septiembre 2026

- [[resumenes/2026-09-30-jerarquia-completa-en-picker\|2026-09-30]] — sub-carpetas de
  ClickUp aplanadas con su ruta en el picker de destino.
- [[resumenes/2026-09-28-claude-cuentas-y-esfuerzo\|2026-09-28]] — cuentas de Claude Code
  (Enterprise y Personal) por tarea, con esfuerzo medio o alto.
- [[resumenes/2026-09-23-promedio-imprevistos-laboral\|2026-09-23]] — promedio de
  imprevistos por día laboral.
- [[resumenes/2026-09-23-modal-area-estado-primero\|2026-09-23]] — el modal de tarea abre
  con área y estado primero.
- [[resumenes/2026-09-23-iterar-sin-friccion\|2026-09-23]] — iteración con el agente: sin
  standby, con estado «iterando» y ClickUp limpio.
- [[resumenes/2026-09-23-insights-conversion-tarea\|2026-09-23]] — insights de
  imprevistos con conversión a tarea y comparativa.
- [[resumenes/2026-09-23-clickup-sin-agentes\|2026-09-23]] — notas de ClickUp en voz del
  dueño, sin rastro de agentes.
- [[resumenes/2026-09-23-chat-respuesta-final-perdida\|2026-09-23]] — el chat en vivo no
  mostraba la respuesta final del agente Claude.
- [[resumenes/2026-09-23-chat-render-sutil\|2026-09-23]] — chat menos invasivo:
  razonamiento y herramientas sutiles.
- [[resumenes/2026-09-23-chat-observador-respuesta-final\|2026-09-23]] — el chat
  observador ya no pierde la respuesta final.
- [[resumenes/2026-09-22-opus-55-selector\|2026-09-22]] — Opus 5.5 en el selector de
  modelo de Claude.
- [[resumenes/2026-09-22-contexto-colapsable-carpeta-nueva\|2026-09-22]] — contexto
  adicional colapsable y carpeta propia al despachar.
- [[resumenes/2026-09-22-agentes-flujo-unificado\|2026-09-22]] — un solo motor de
  ejecución para los agentes.
- [[resumenes/2026-09-21-ancho-convex\|2026-09-21]] — ancho de banda de Convex sin perder
  reactividad.
- [[resumenes/2026-09-11-responder-correo-con-agente\|2026-09-11]] — responder correos con
  el agente.
- [[resumenes/2026-09-11-ausencias-insights\|2026-09-11]] — períodos de ausencia anotados
  en insights.
- [[resumenes/2026-09-08-auto-tarea-correo\|2026-09-08]] — correo nuevo genera la tarea
  automática «pendiente».
- [[resumenes/2026-09-07-identidad-chat-observable\|2026-09-07]] — identidad de
  agente y modelo visible, y chat observable.
- [[resumenes/2026-09-07-claude-code-segundo-agente\|2026-09-07]] — Claude Code como
  segundo agente del puente.

### Agosto 2026

- [[resumenes/2026-08-31-ingesta-correos-outlook\|2026-08-31]] — ingesta de correos de
  Outlook hacia Convex por Power Automate.

## PRDs hechos

| PRD | Módulo | Qué |
|---|---|---|
| [[prds/cristian/correos/2026-08-31-ingesta-outlook-power-automate\|2026-08-31-ingesta-outlook-power-automate]] | correos | Ingesta de correos de Outlook hacia Convex por Power Automate |
| [[prds/cristian/correos/2026-09-08-auto-tarea-pendiente\|2026-09-08-auto-tarea-pendiente]] | correos | Correo nuevo genera tarea automática «pendiente» |
| [[prds/cristian/correos/2026-09-11-responder-correo-con-agente\|2026-09-11-responder-correo-con-agente]] | correos | Responder correos con el agente |
| [[prds/cristian/correos/2026-10-14-limpieza-burst-y-filtro-antiguedad\|2026-10-14-limpieza-burst-y-filtro-antiguedad]] | correos | Limpieza del burst de correos y filtro de antigüedad en el webhook |
| [[prds/cristian/clickup/2026-09-30-jerarquia-completa-en-picker\|2026-09-30-jerarquia-completa-en-picker]] | clickup | Jerarquía completa de ClickUp en el picker de destino |
| [[prds/cristian/agente/2026-09-07-claude-code-segundo-agente\|2026-09-07-claude-code-segundo-agente]] | agente | Claude Code como segundo agente del puente |
| [[prds/cristian/agente/2026-09-07-estrategia-git-desarrollo\|2026-09-07-estrategia-git-desarrollo]] | agente | Estrategia de Git explícita para tareas de desarrollo |
| [[prds/cristian/agente/2026-09-07-identidad-chat-observable-e-riendas\|2026-09-07-identidad-chat-observable-e-riendas]] | agente | Identidad de agente y modelo visible, chat observable y modo de ejecución |
| [[prds/cristian/agente/2026-09-07-redireccion-en-vivo\|2026-09-07-redireccion-en-vivo]] | agente | Redirección del agente en vivo, sin cola de entrega |
| [[prds/cristian/agente/2026-09-21-adjuntos-tareas\|2026-09-21-adjuntos-tareas]] | agente | Adjuntar archivos de contexto (por ejemplo Excel) a una tarea delegada |
| [[prds/cristian/agente/2026-09-21-ancho-convex\|2026-09-21-ancho-convex]] | agente | Ancho de banda de Convex sin perder reactividad |
| [[prds/cristian/agente/2026-09-21-carpeta-custom\|2026-09-21-carpeta-custom]] | agente | Carpeta de trabajo customizada, local y sin git |
| [[prds/cristian/agente/2026-09-21-zchat-bind-sesion\|2026-09-21-zchat-bind-sesion]] | agente | Bind temprano de sesión: el chat no queda «esperando sesión» |
| [[prds/cristian/agente/2026-09-22-opus-55-selector\|2026-09-22-opus-55-selector]] | agente | Opus 5.5 en el selector de modelo de Claude |
| [[prds/cristian/agente/2026-09-23-chat-observador-respuesta-final\|2026-09-23-chat-observador-respuesta-final]] | agente | El chat observador pierde la respuesta final de la corrida |
| [[prds/cristian/agente/2026-09-23-chat-render-sutil\|2026-09-23-chat-render-sutil]] | agente | Chat menos invasivo: razonamiento y herramientas sutiles |
| [[prds/cristian/agente/2026-09-23-chat-respuesta-final-perdida\|2026-09-23-chat-respuesta-final-perdida]] | agente | El chat en vivo no muestra la respuesta final del agente Claude |
| [[prds/cristian/agente/2026-09-23-clickup-sin-agentes\|2026-09-23-clickup-sin-agentes]] | agente | ClickUp sin rastro de agentes: notas en voz del dueño |
| [[prds/cristian/agente/2026-09-23-insights-conversion-tarea\|2026-09-23-insights-conversion-tarea]] | agente | Insights de imprevistos: conversión a tarea y comparativa |
| [[prds/cristian/agente/2026-09-23-iterar-sin-friccion\|2026-09-23-iterar-sin-friccion]] | agente | Iteración sin fricción con el agente |
| [[prds/cristian/agente/2026-09-23-modal-area-estado-primero\|2026-09-23-modal-area-estado-primero]] | agente | Orden del modal de tarea: área y estado primero |
| [[prds/cristian/agente/2026-09-23-promedio-imprevistos-laboral\|2026-09-23-promedio-imprevistos-laboral]] | agente | Promedio de imprevistos por día laboral |
| [[prds/cristian/agente/2026-09-28-claude-cuentas-y-esfuerzo\|2026-09-28-claude-cuentas-y-esfuerzo]] | agente | Cuentas de Claude Code (Enterprise y Personal) con esfuerzo medio o alto |
| [[prds/cristian/agente/2026-10-06-recoverstuck-liviano\|2026-10-06-recoverstuck-liviano]] | agente | recoverStuck liviano: bajar el I/O diario de Convex |
| [[prds/cristian/agente/2026-12-23-hooks-duplicados\|2026-12-23-hooks-duplicados]] | agente | Saneamiento del instalador de hooks del puente (PR #7) |

## Decisiones recientes

- [[brain/decisiones#2026-12-23 — Detectar las entradas del instalador por el comando parseado|2026-12-23]] —
  el instalador marca sus entradas por el comando ya parseado, no por el JSON serializado.
- [[brain/decisiones#2026-12-23 — Sin config de ZCode, omitir y seguir con Claude|2026-12-23]] —
  sin config de ZCode el instalador avisa y sigue; no crea un config vacío.
- [[brain/decisiones#2026-12-23 — Adoptar la estructura de documentación hacia adelante|2026-12-23]] —
  se monta `docs/` hacia adelante, sin reescribir lo que ya existe.

## Flujos críticos (no romper)

1. **Sesión:** login con challenge firmado por clave RSA.
2. **Tareas:** crear, editar y reordenar tareas y sub-tareas, y cambiar de estado.
3. **ClickUp:** sincronización de ida y vuelta con las tareas gemelas; un borrado se
   propaga.
4. **Correos:** el webhook de Power Automate crea la tarea automática.
5. **Agente delegado:** crear la tarea, despachar, recibir el informe, revisar y aprobar.
6. **Escritorio intacto:** la vista de escritorio no cambia (compuerta de pixel-diff
   contra su baseline).

## Mapa del vault

- `prds/` — especificaciones antes de programar (`cristian/agente`, `cristian/clickup`,
  `cristian/correos`, `cristian/docs`)
- `resumenes/` — qué, cómo y por qué de cada cambio, uno por pull request
- `brain/decisiones.md` — el "por qué" de las decisiones de diseño
- `brain/aprendizajes.md` — trampas y lecciones que conviene repetir
- `brain/convenciones.md` — el contrato del proyecto (dueños, nombres, comandos)
- `historico/` — documentación congelada, solo lectura
- `notas/` — ideas previas al PRD (nace con la primera nota, con
  `templates/NOTA-RAPIDA.md`)
- Fuera del vault: `AGENTS.md` (reglas del agente), `CONTRATO_AGENTE.md` (contrato de los
  agentes delegados), `agent-bridge/README.md` (puente), `openspec/` (especificaciones
  estables), `README.md` (puesta en marcha y deploy), `templates/` (moldes oficiales).

## Deuda conocida

- El PRD de contexto colapsable quedó «en desarrollo» y el de revisión del contrato no
  tiene fila «Estado».
- Los 22 resúmenes usan `AAAA-MM-DD-<slug>.md`; 16 coinciden con el nombre de su PRD. El
  paquete pide `AAAA-MM-DD-pr<N>-<slug>.md`.
- Conviven dos formatos de PRD: los 26 anteriores no tienen la fila «Rama / PR» ni todas
  las secciones del molde oficial.
- El instalador de hooks reemplaza entero un grupo que mezcla un hook del puente con uno
  ajeno, y no detecta entradas escritas cuando el repo estaba en otra carpeta.
- El `README.md` de la raíz está escrito en voseo, contra la regla de español neutro de
  `AGENTS.md`.
- No hay `brain/runbooks.md`: los procedimientos del puente viven en
  `agent-bridge/README.md`.
- Falta cerrar la Fase 0 del checklist (acuerdo de dueños) si Fernando entra al repo.

## Qué necesito ahora (pizarrón de la semana)

- [Cris] Revisar y mergear el PR #7 (hooks) y el PR #8 (esta adopción). Después de cada
  merge, mover los PRDs de «activos» a «hechos» en este índice.
- [Cris] Abrir `docs/` como vault en Obsidian y comprobar que los enlaces navegan.
- [Cris] Decidir si los resúmenes nuevos usan `AAAA-MM-DD-pr<N>-<slug>.md`, como pide el
  paquete.
- [Cris] Cerrar el PRD de contexto colapsable y ponerle «Estado» al de revisión del
  contrato.
- [Cris] Después de mergear el PR #7, correr `npm run agent-bridge:hooks` una vez.
- [Cris y Fernando, si entra al repo] Acordar dueños de módulos y zona compartida.
