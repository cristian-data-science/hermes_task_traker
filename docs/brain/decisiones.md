# Decisiones de diseño — Hermes Task Tracker

*(Se acumulan una debajo de otra con el molde `templates/DECISION.md`. Toda decisión que
afecte a ambos o que sea difícil de revertir se registra aquí. Si el proyecto se pregunta
"¿por qué hicimos esto así?", la respuesta está en este archivo, no en la memoria.)*

## 2026-12-23 — Detectar las entradas del instalador por el comando parseado

| Campo | Valor |
|---|---|
| Fecha | 2026-12-23 |
| Autor | Cristian |
| Estado | aceptada (PR #7) |

### Contexto

`agent-bridge/register-hooks.mjs` detectaba sus propias entradas con
`JSON.stringify(group).includes(BRIDGE_DIR)`. `JSON.stringify` escapa las
barras y en Windows la ruta nunca coincidía: cada corrida sumaba una copia.
Llegaron a 3 en ZCode y 2 en cada cuenta de Claude.

### Decisión

Comparar `BRIDGE_DIR` contra el `command` ya parseado de cada hook, sin
distinguir mayúsculas en Windows. Las entradas se siguen marcando por la ruta
del comando, porque el config de ZCode lleva schema estricto y no admite claves
custom.

### Alternativas consideradas

- **Escapar la ruta a mano antes de comparar contra el JSON:** dependía de cómo
  Node serializa; frágil.
- **Marcar las entradas con una clave custom (`__bridge`):** invalida todo el
  config de ZCode ("Model config is missing").

### Consecuencias

- Positivas: el instalador vuelve a ser idempotente y `--remove` encuentra lo
  que debe quitar.
- Costos que asumimos: un grupo con un hook del puente y otro ajeno se
  reemplaza entero; si el repo cambia de carpeta, las entradas viejas no se
  detectan.
- Revisar si: el repo se muda de ruta, o ZCode relaja el schema del config.

## 2026-12-23 — Sin config de ZCode, omitir y seguir con Claude

| Campo | Valor |
|---|---|
| Fecha | 2026-12-23 |
| Autor | Cristian |
| Estado | aceptada (PR #7) |

### Contexto

Si no existía `~/.zcode/cli/config.json`, el instalador terminaba con código 1
antes de registrar en las cuentas de Claude. En la máquina de Cris nunca pasa,
pero en una instalación nueva el instalador entero no servía.

### Decisión

Omitir ZCode con un aviso en consola y seguir con las cuentas de Claude. No se
crea un config vacío.

### Alternativas consideradas

- **Seguir abortando:** dejaba a Claude sin hooks por algo que no le afecta.
- **Crear un config vacío:** ZCode lo rechaza si no tiene modelo ni proveedor.

### Consecuencias

- Positivas: una instalación nueva queda con los hooks de Claude aunque ZCode
  no esté configurado.
- Costos que asumimos: el aviso sale solo por consola.
- Revisar si: ZCode empieza a aceptar un config solo con hooks.

## 2026-12-23 — Adoptar la estructura de documentación hacia adelante

| Campo | Valor |
|---|---|
| Fecha | 2026-12-23 |
| Autor | Cristian |
| Estado | propuesta (pendiente de merge) |

### Contexto

El repo tenía PRDs y resúmenes, pero no índice, cerebro ni templates. Además,
varios PRDs y su resumen comparten nombre de archivo, así que un wikilink corto
es ambiguo en Obsidian.

### Decisión

Montar `00-INDICE.md`, `brain/` y `templates/` siguiendo el checklist oficial
de adopción: hacia adelante, sin reescribir PRDs viejos y sin renombrar los
resúmenes existentes. Los enlaces del vault se escriben con ruta. Queda abierta
la decisión sobre el nombre de los resúmenes nuevos.

### Alternativas consideradas

- **Migrar todo al formato oficial de una vez:** es la reorganización grande
  que el checklist desaconseja en un proyecto existente.
- **Renombrar los 22 resúmenes con `pr<N>`:** rompe enlaces ya compartidos
  hasta que se ajusten todos.

### Consecuencias

- Positivas: cada sesión arranca con el mapa, las reglas y los moldes a mano.
- Costos que asumimos: conviven dos formatos de PRD (los 26 anteriores, sin la
  fila «Rama / PR», y los nuevos con el molde oficial).
- Revisar si: entra Fernando al repo (hay que acordar dueños) o el nombre de
  resúmenes sin `pr<N>` vuelve a causar enlaces ambiguos.
