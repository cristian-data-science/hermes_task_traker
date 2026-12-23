# Resumen post-implementación — Saneamiento del instalador de hooks del puente

**PRD:** `docs/prds/cristian/agente/2026-12-23-hooks-duplicados.md`
**Fecha:** 2026-12-23 · **Deploy:** no aplica (script local; sin cambios en la app ni en Convex) · **Rama:** `fix/cristian/hooks-duplicados`

## 1. Qué se implementó

- **`register-hooks.mjs` vuelve a ser idempotente en Windows.**
  `isBridgeEntry(group)` compara `BRIDGE_DIR` contra el `command` ya parseado
  de cada hook del grupo, en vez de contra `JSON.stringify(group)`.
- **La comparación ignora mayúsculas y minúsculas en Windows**, porque el
  sistema de archivos tampoco las distingue y la carpeta desde la que se lanza
  el script puede estar escrita de otra forma.
- **Registrar activa los hooks:** `enabled: true` va después del spread.
  Antes un `enabled: false` se conservaba. `--remove` no lo toca.
- **Sin config de ZCode el instalador sigue:** lo omite con un aviso y registra
  en las cuentas de Claude. Antes terminaba con código 1 antes de llegar a
  Claude. No crea un config vacío (ZCode lo rechaza sin modelo ni proveedor).
- `--remove` usa la misma detección, así que ahora también quita las copias que
  antes no encontraba.
- **Kit de pruebas nuevo:** `agent-bridge/register-hooks.test.mjs` (64 casos,
  `node:test`, sin dependencias nuevas) y el script
  `npm run agent-bridge:test`. Corre el script real contra un HOME temporal.
- Las tres configs reales quedaron con una copia por evento (limpieza manual
  del 2026-12-23, backups `*.bak-20261223-hooks` junto a cada archivo).

## 2. Cómo se hizo (decisiones técnicas)

- **Causa de los duplicados:** `JSON.stringify` escapa las barras (`\` pasa a
  `\\`), y `BRIDGE_DIR` tiene barras simples. El `includes` daba `false` para
  las entradas que el propio instalador había escrito: `cleanBridgeHooks` no
  quitaba nada y cada corrida agregaba una copia.
- **Comparar el comando parseado, no normalizar el JSON:** las entradas se
  marcan por la ruta del comando porque el config de ZCode lleva schema
  estricto (no admite claves custom). Se descartó seguir con `JSON.stringify`
  con la ruta escapada a mano: dependía de cómo Node serializa.
- **Sin config de ZCode, omitir y no crear:** crear un config solo con `hooks`
  dejaría a ZCode sin modelo ni proveedor ("Model config is missing"). Se
  descartó también abortar como antes: dejaba a Claude sin hooks por algo que
  no le afecta.
- **Pruebas de caja negra por subproceso:** el instalador corre `main()` al
  importarse. En vez de refactorizarlo para exportar funciones, cada caso lo
  ejecuta con `USERPROFILE` y `HOME` apuntando a `%TEMP%`. Una guarda al inicio
  aborta todo el archivo si `os.homedir()` no respeta el HOME temporal, para
  que ninguna corrida caiga en las configs reales.
- **Alcance ampliado a petición de Cris:** `enabled` y el config ausente se
  detectaron con el kit de pruebas y entraron al mismo PRD.

## 3. Verificación (evidencia)

| Chequeo | Resultado |
|---|---|
| Kit final contra el instalador original de `master` | **38 de 64 fallan** |
| Kit final contra el instalador arreglado | **64 de 64 pasan** (≈3,7 s, Node 22.23.4) |
| `node --check` del instalador y del kit | pasa |
| Réplica del estado real (solo el bloque `hooks` de los backups) en un HOME temporal, 2 corridas | ZCode 3 → **1**; Enterprise 2 → **1** (Stop queda con 3 hooks: 1 del puente y los 2 `curl` intactos); Personal 2 → **1**; código 0 en ambas corridas |
| Hooks `curl` de Enterprise tras la réplica | idénticos al original en los 5 eventos |
| Configs reales durante las pruebas | sin cambios en ningún momento: 1 hook del puente por evento |
| Carpetas temporales tras el kit | 0 restantes |

No se corrió `tsc -b && vite build`: el cambio no toca `src/` ni `convex/`. No
se verificó interfaz en navegador: el cambio es un script de terminal.

## 4. Qué probar para confiar

1. `npm run agent-bridge:test` → `# pass 64` y `# fail 0`.
2. Correr `npm run agent-bridge:hooks` y contar en PowerShell (valores
   esperados entre paréntesis):

   ```powershell
   (Get-Content "$HOME\.zcode\cli\config.json" -Raw | ConvertFrom-Json).hooks.events.Stop.Count            # 1
   (Get-Content "$HOME\.zcode\cli\config.json" -Raw | ConvertFrom-Json).hooks.enabled                     # True
   (Get-Content "$HOME\.claude\settings.json" -Raw | ConvertFrom-Json).hooks.Stop.Count                   # 3 (1 del puente + 2 curl)
   (Get-Content "$HOME\.claude-personal\settings.json" -Raw | ConvertFrom-Json).hooks.SessionStart.Count   # 1
   ```

3. Repetir la corrida del paso 2: los números no cambian.

## 5. Efectos secundarios, deudas y pasos manuales

- **Sin efectos secundarios en sesiones normales:** los dos hooks siguen siendo
  no-op salvo en corridas despachadas por el puente.
- **Cambio de comportamiento a tener presente:** correr el instalador con
  `hooks.enabled` en `false` ahora lo deja en `true`. Para apagar los hooks se
  usa `--remove` o se cambia a mano después.
- **Paso manual tras el merge (Cris):** correr `npm run agent-bridge:hooks` una
  vez. Con las configs ya limpias el resultado es el mismo, pero confirma en tu
  máquina que no agrega copias y deja el backup con la fecha.
- **Limitaciones que se mantienen:** un grupo cuenta como del puente si
  **algún** hook suyo apunta a `agent-bridge`; si alguien mezcló un hook ajeno
  en ese grupo, se pierde (caso Z17). Si el repo cambia de carpeta, las
  entradas con la ruta anterior no se detectan (caso X57).
- **Estructura `docs/`:** al escribir este PRD el repo no tenía `00-INDICE.md`,
  `brain/` ni templates, y el documento imitó el formato de los existentes. Se
  monta en un PR aparte.
