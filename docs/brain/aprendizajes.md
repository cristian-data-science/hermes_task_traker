# Aprendizajes — Hermes Task Tracker

*(Se acumulan una debajo de otra con el molde `templates/APRENDIZAJE.md`. Cada vez que
descubrimos algo que conviene repetir —un prompt que funcionó, una trampa de la IA, un
atajo— se registra aquí.)*

## 2026-12-23 — No compares rutas contra JSON serializado

| Campo | Valor |
|---|---|
| Fecha | 2026-12-23 |
| Autor | Cristian |
| Tags | #proceso #herramienta |

### Situación

El instalador de hooks buscaba la carpeta del puente dentro de
`JSON.stringify(entrada)`. En Windows nunca la encontraba y cada corrida
agregaba una copia, durante tres meses, sin que nadie lo notara.

### Qué aprendimos

`JSON.stringify` escapa las barras (`\` pasa a `\\`). Una ruta con barras
simples nunca aparece dentro de un JSON serializado. En Linux no se nota porque
la ruta usa `/`.

### Regla nueva que adoptamos

Al buscar una ruta o un valor dentro de datos de configuración, comparar contra
los campos ya parseados, nunca contra el texto serializado.

### Código que funciona

```js
// mal:  JSON.stringify(group).includes(BRIDGE_DIR)
// bien (en Windows, comparando sin distinguir mayúsculas):
(group?.hooks ?? []).some(
  (h) => typeof h?.command === "string" && foldCase(h.command).includes(foldCase(BRIDGE_DIR)),
);
```

## 2026-12-23 — Probar los scripts que escriben en `~/` con un HOME temporal

| Campo | Valor |
|---|---|
| Fecha | 2026-12-23 |
| Autor | Cristian |
| Tags | #proceso #herramienta |

### Situación

Había que probar más de 60 veces un instalador que modifica
`~/.zcode/cli/config.json` y `~/.claude*/settings.json`, sin tocar las configs
reales ni copiar sus claves.

### Qué aprendimos

Basta con correr el script en un subproceso con `USERPROFILE` y `HOME` apuntando
a una carpeta de `%TEMP%`: `os.homedir()` del hijo sigue ese valor. No hizo
falta refactorizar el script para exportar funciones.

### Regla nueva que adoptamos

Toda prueba de un script que escriba en la carpeta del usuario corre contra un
HOME temporal, y empieza con una guarda que aborta si el HOME temporal no se
respeta.

### Código que funciona

```js
const env = { ...process.env, USERPROFILE: home, HOME: home };
spawnSync(process.execPath, [script], { env, encoding: "utf8" });
```

## 2026-12-23 — Un valor antes del spread no impone nada

| Campo | Valor |
|---|---|
| Fecha | 2026-12-23 |
| Autor | Cristian |
| Tags | #lenguaje #trampa |

### Situación

El instalador escribía `{ enabled: true, ...hooks }` para activar los hooks, y
un `enabled: false` se conservaba. El kit de pruebas lo destapó.

### Qué aprendimos

En un literal de objeto, las claves que vienen después pisan a las anteriores.
`{ a: 1, ...obj }` deja `a` con el valor de `obj`.

### Regla nueva que adoptamos

Los valores que deben imponerse se escriben después del spread, y se cubren con
un caso de prueba.

## 2026-12-23 — Los comandos de un resumen se prueban como los va a escribir Cris

| Campo | Valor |
|---|---|
| Fecha | 2026-12-23 |
| Autor | Cristian |
| Tags | #proceso #herramienta |

### Situación

Un resumen llevaba comandos de PowerShell para contar hooks. Verificados desde
Git Bash fallaban dos veces, porque Bash expande `$HOME` antes de pasárselos a
PowerShell.

### Qué aprendimos

Un comando puede estar bien y fallar solo por el shell desde el que se probó. En
este repo se mezclan Git Bash y PowerShell.

### Regla nueva que adoptamos

Todo comando que quede escrito en un resumen se ejecuta una vez tal como lo va
a escribir la persona: los de PowerShell, desde un archivo `.ps1`.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\verificar.ps1
```
