# Instrucciones del repo — Hermes Task Tracker

## Idioma: español neutro, SIEMPRE

Todo texto que produzcas (respuestas, resúmenes, reportes, comentarios, chats,
avisos WhatsApp, textos de UI, documentación) debe estar en **español neutro
con "tú"**:

- Nada de voseo argentino/rioplatense: no uses "vos", "tenés", "hacé", "poné",
  "probá", "mirá", "decí", "andá", ni imperativos en -á/-é/-í ("respondé",
  "revisá", "tocalá"…). Usa las formas de tú: "responde", "revisa", "prueba".
- Nada de "che", "vos sabés", "después te aviso" estilo coloquial rioplatense.
- Trato: "tú" (nunca "vos"); mantén el tono directo y técnico de siempre.
- El código, identificadores y logs técnicos quedan como estén.

Esta regla aplica también a los textos que escribas PARA otros componentes
(prompts del puente, notificaciones, copy de UI): el voseo se contagia — si el
prompt habla en voseo, el agente responde en voseo.

## Reglas de trabajo (el ciclo, no negociables)

1. **Nunca implementes nada sin un PRD.** Si no existe
   `docs/prds/<dueño>/<módulo>/AAAA-MM-DD-<slug>.md` para esta tarea, detente y
   ayúdame a escribirlo primero con `templates/PRD.md`.
2. **Implementa con el prompt largo, no por partes:**
   - Implementa el PRD completo que te indico.
   - Invéntate al menos 50 casos de prueba a partir de los del PRD y pruébalos
     todos.
   - Abre el navegador y verifica la interfaz con tus propios ojos; si ves un
     error, arréglalo. Si el cambio no tiene interfaz, dilo en el resumen.
   - Solo puedes terminar cuando esté production-ready.
   - Al terminar, escribe `docs/resumenes/YYYY-MM-DD-<slug>.md` con
     `templates/RESUMEN-POST-IMPLEMENTACION.md`: qué se implementó, cómo, y por
     qué es la mejor forma (incluye alternativas descartadas). El mismo texto va
     en el cuerpo del pull request.
3. **Al arrancar la sesión**, antes de tocar nada: `git pull`, y lee
   `docs/00-INDICE.md` y `docs/brain/convenciones.md`.
4. **Respeta la propiedad de los módulos** (ver `docs/brain/convenciones.md`):
   si la tarea toca el módulo del compañero, detente y pregúntame.
5. **Mantén el cerebro al día:** después de cada merge, actualiza
   `docs/00-INDICE.md` y propón entradas para `docs/brain/decisiones.md` y
   `docs/brain/aprendizajes.md`.
6. **Los documentos salen de un molde:** copia el que corresponda de
   `templates/` (el índice de moldes es `templates/_LEEME.md`). No se inventa
   una estructura nueva por documento.

## El proyecto en 5 líneas

- Qué es: app web de gestión de tareas con vistas Kanban y lista, sub-tareas,
  sincronización con ClickUp, ingesta de correos de Outlook por Power Automate,
  insights de imprevistos y delegación de tareas a agentes de código (ZCode y
  Claude Code) desde el puente local `agent-bridge/`.
- Stack: React + Vite + TypeScript y Tailwind (`src/`), Convex (`convex/`),
  puente local en Node ESM (`agent-bridge/`), Playwright para E2E
  (`tests-e2e/`).
- Cómo correr en local: `npx convex dev` en una terminal y `npm run dev` en
  otra (http://localhost:5173).
- Cómo correr tests: `npx playwright test` (E2E) y `npm run agent-bridge:test`
  (puente).
- Cómo se despliega: `npx convex deploy --cmd "npm run build"`; el frontend en
  Vercel. Detalle en `README.md`, sección «Deploy a producción».

## Zonas delicadas (tratar con cuidado extra)

- **Autenticación** (`convex/auth.ts`, `authGuard.ts`, `authQuery.ts`): login
  con challenge firmado por clave RSA. Las claves viven en `keys/` (ignorado
  por git) y los secretos `HERMES_RSA_PUBLIC_KEY` y `HERMES_ADMIN_TOKEN` en
  Convex. Nunca se commitean ni se imprimen en logs, resúmenes o chats.
- **Sincronización con ClickUp** (`convex/clickup.ts`): cada tarea tiene una
  gemela en ClickUp y borrar una tarea dispara el borrado de la gemela. Las
  operaciones masivas sobre tareas se hacen con snapshot previo (ver
  `docs/resumenes/2026-10-14-limpieza-burst-correos.md`).
- **Webhook de correos** (`convex/correos.ts`): lo llama Power Automate con
  `POWER_AUTOMATE_TOKEN`; descarta los correos de más de 14 días.
- **Ancho de banda de Convex:** hay una meta diaria de I/O que se mide después
  de cada cambio en consultas (ver los resúmenes de ancho de banda y de
  recoverStuck). Un cambio en una query o en una subscripción se mide antes y
  después.
- **Puente (`agent-bridge/`)**: escribe configs globales del usuario
  (`~/.zcode/cli/config.json`, `~/.claude*/settings.json`). Siempre con backup,
  y toda prueba suya corre contra un HOME temporal. El config de ZCode lleva
  schema estricto: una clave custom lo invalida por completo. Lee
  `agent-bridge/README.md` antes de tocarlo.
- **Escritorio intacto:** el service worker solo se registra en móvil, y la
  vista de escritorio tiene una compuerta de pixel-diff contra su baseline
  (`npx playwright test`).
- **Zona compartida entre módulos:** `convex/schema.ts`, `convex/tasks.ts` y
  `src/components/TaskModal.tsx` (ver `docs/brain/convenciones.md`).

## Estilo de código

- Componentes React en `src/components/` (PascalCase, un componente por
  archivo); funciones de Convex en `convex/*.ts` agrupadas por dominio
  (`tasks`, `clickup`, `correos`, `agent`); el puente en Node ESM
  (`agent-bridge/*.mjs`).
- Los textos para personas (UI, notificaciones, documentación) van en español
  neutro con «tú», según la regla de arriba.
- Prioriza claridad sobre ingenio; el que lee después puede ser el compañero o
  el agente.

## Definición de production-ready

- Sin errores en consola del navegador ni en logs del servidor
- Probado en navegador con datos reales en los flujos del PRD
- Casos de prueba del PRD pasando
- Resumen post-implementación escrito

## Referencias

- Contrato de los agentes delegados: `CONTRATO_AGENTE.md` (raíz).
- Metodología DataCEF: el ciclo completo vive en la skill
  `datacef-flujo-trabajo` de ZCode; los moldes, en `templates/`.
