# PRD: saneamiento del instalador de hooks del puente (duplicados en Windows, `enabled` y config de ZCode ausente)

| Campo | Valor |
|---|---|
| Fecha | 2026-12-23 |
| Dueño | Cristian |
| Módulo | agente (puente local: `agent-bridge/register-hooks.mjs`) |
| Estado | hecho (verificado con 64 pruebas; en PR, pendiente de revisión y merge) |

## 1. Problema

1. `register-hooks.mjs` se declara idempotente: limpia sus entradas anteriores y
   vuelve a registrar una. Pero las detecta con
   `JSON.stringify(group).includes(BRIDGE_DIR)`, y `JSON.stringify` escapa las
   barras (`\` pasa a `\\`). En Windows la ruta real nunca coincide: "limpiar"
   no borra nada y cada corrida agrega otra copia.
2. Evidencia: las 3 corridas del instalador (01-sep, 07-sep y 29-sep, según sus
   backups con fecha) dejaron 3 copias de Stop y de SessionStart en
   `~/.zcode/cli/config.json`; las 2 corridas posteriores dejaron 2 copias en
   `~/.claude/settings.json` y en `~/.claude-personal/settings.json`.
3. Costo: los dos hooks son no-op en sesiones normales, así que el efecto era
   lanzar `node` de más (3 veces al iniciar la sesión, 3 en cada stop) e
   inyectar 3 veces el contexto de la tarea en las corridas despachadas por el
   puente.
4. Dos rarezas más del mismo instalador, destapadas por el kit de pruebas:
   - Escribe `{ enabled: true, ...hooks }`. Como el spread va después, **no
     fuerza** `enabled: true`: un `false` se conservaba y los hooks quedaban
     registrados pero apagados.
   - Si no existe `~/.zcode/cli/config.json`, termina con código 1 **antes** de
     registrar en Claude. En la máquina de Cris nunca ocurre, pero en una
     instalación nueva el instalador entero no sirve.

## 2. Para quién

> **Cris**, que corre `npm run agent-bridge:hooks` después de actualizar el
> puente y necesita que el instalador reemplace sus entradas en vez de
> acumularlas, y que deje los hooks encendidos.

## 3. Solución

- `isBridgeEntry(group)` compara `BRIDGE_DIR` contra el `command` ya parseado
  de cada hook del grupo, no contra el JSON serializado.
- En Windows la comparación ignora mayúsculas y minúsculas (el sistema de
  archivos tampoco las distingue, y la carpeta desde la que se lanza el script
  puede estar escrita de otra forma).
- Al registrar, `enabled` va **después** del spread: queda en `true`. `--remove`
  no lo toca.
- Si no existe el config de ZCode, lo omite con un aviso
  (`hooks ZCode: sin config (…), se omite`) y sigue con las cuentas de Claude.
  No crea un config vacío: sin modelo ni proveedor ZCode lo rechaza ("Model
  config is missing").
- Las tres configs reales ya quedaron con una copia por evento el 2026-12-23
  (limpieza manual, backups `*.bak-20261223-hooks` junto a cada archivo). Este
  PRD evita que se vuelvan a duplicar.

```
npm run agent-bridge:hooks
        │
        ▼
¿existe el config de ZCode? ──no──► aviso «sin config, se omite» ──┐
        │ sí                                                     │
        ▼                                                        │
leer config ──► quitar grupos del puente ──► agregar 1 Stop + 1 SessionStart ──► escribir (backup con fecha, enabled true)
               (ahora sí los encuentra)                          │
                                                                   ▼
                                                     registrar en cada cuenta de Claude
```

## 4. Alcance

- Cambian tres cosas: la detección (`isBridgeEntry`), el orden de `enabled` al
  registrar y el chequeo de existencia del config de ZCode. El formato de la
  entrada, los backups con fecha y `--remove` se mantienen; `--remove` también
  mejora porque usa la misma detección.
- **Alcance ampliado el mismo día, a petición de Cris:** los dos puntos del
  problema 4 entraron al PRD cuando el kit de pruebas los destapó.
- Un grupo cuenta como del puente si **algún** hook suyo apunta a
  `agent-bridge`. Si alguien mezcló en ese mismo grupo un hook ajeno, se pierde
  (comportamiento anterior; caso Z17).
- Si el repo cambia de carpeta, las entradas escritas con la ruta anterior no
  se detectan (comportamiento anterior; caso X57).
- No hay interfaz: es un script de terminal. No corresponde verificación en
  navegador.

## 5. Casos de prueba

Viven en `agent-bridge/register-hooks.test.mjs` (64 casos, `node:test`, sin
dependencias nuevas) y se corren con `npm run agent-bridge:test`. Ejecutan el
script real contra un HOME temporal (`%TEMP%`), sin tocar `~/.zcode` ni
`~/.claude`.

| Grupo | Casos | Qué cubre |
|---|---|---|
| Z | Z1–Z18, Z62 | Registro en ZCode: desde cero, ya registrado, 3 y 5 copias, mayúsculas de la ruta, `enabled` en false o ausente, hooks y eventos ajenos, grupos mal formados |
| C | C19–C26 | Cuenta Claude Enterprise, incluido el estado real con hooks `curl` |
| P | P27–P30 | Cuenta Claude Personal |
| B | B31–B35 | Backups con fecha |
| R | R36–R42 | `--remove`, incluido que no cambia `enabled` |
| I | I42–I45 | Idempotencia: corridas repetidas dejan el archivo idéntico byte a byte |
| F | F46–F50 | Formato exacto de la entrada, sin claves extra |
| X | X51–X61, X63 | Robustez y limitaciones documentadas; config de ZCode ausente |

Los que cubren el arreglo:

1. Config de ZCode ya registrada (una copia por evento): otra corrida deja una
   y una (Z3).
2. Config con 3 copias por evento, el estado real de ZCode: queda una y una
   (Z4).
3. Claude con 2 copias y hooks `curl` ajenos: queda una del puente y los `curl`
   intactos (C21).
4. Ruta escrita con otras mayúsculas: se detecta igual (Z6, C23).
5. Tres corridas seguidas: el archivo final es idéntico byte a byte al de la
   primera (I42, I43).
6. `--remove` sobre 3 copias: quedan cero (R36).
7. `hooks.enabled` en false o ausente → queda en `true` al registrar (Z9, Z62);
   `--remove` no lo cambia (R42).
8. Sin config de ZCode → avisa, no lo crea y registra en Claude; también con
   `--remove` (X61, X63).

Con el instalador original de `master` fallan 38 de 64; con el arreglo pasan
64 de 64 (ver el resumen en
`docs/resumenes/2026-12-23-hooks-duplicados.md`).

## 6. Criterios de aceptación

- [x] `npm run agent-bridge:test` pasa completo (64 de 64).
- [x] `node --check agent-bridge/register-hooks.mjs` pasa.
- [x] Las tres configs reales tienen un hook del puente por evento.
- [ ] Tras el merge, una corrida real de `npm run agent-bridge:hooks` deja una
  copia por evento (paso manual de Cris).
