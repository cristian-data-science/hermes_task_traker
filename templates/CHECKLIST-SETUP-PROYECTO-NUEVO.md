# Lista de verificación: configuración de proyecto NUEVO desde cero

*(Molde replicable para cualquier proyecto que empecemos de cero. Ejemplo de referencia:
Proyecto GPS — rastreo de flota. El orden importa: el PRD #1 va ANTES de la primera línea
de código. Cada fase se completa antes de pasar a la siguiente.)*

## Fase 0 — Decisión (antes de tocar código)

- [ ] Nota rápida con la idea (`NOTA-RAPIDA.md`): qué es, para quién, por qué ahora
- [ ] Conversación del equipo: ¿vale la pena? ¿quién es dueño de qué?
- [ ] Si avanzamos: PRD #1 escrito (`PRD.md`) — el corazón del producto en una pantalla

## Fase 1 — Repositorio

- [ ] Crear repo `gps` (GitHub) y clonarlo en una ruta fija
- [ ] Estructura base del stack elegido (Vite/React, Flask, lo que sea) y primer commit
- [ ] `.gitignore` estándar (node_modules, .env, etc.)
- [ ] Proteger rama `main` (pull request obligatorio, sin push directo)

## Fase 2 — Documentación y cerebro

- [ ] Copiar la carpeta `templates/` al repo y armar `docs/`:
  ```
  gps/
  ├── AGENTS.md                  ← copiar REGLAS-AGENTE.md y ajustar
  ├── src/ ...
  └── docs/
      ├── 00-INDICE.md           ← desde INDICE-CEREBRO.md
      ├── prds/cristian/  prds/fernando/
      ├── resumenes/  notas/
      └── brain/ (decisiones, aprendizajes, convenciones, runbooks)
  ```
- [ ] Rellenar `brain/convenciones.md` (dueños, stack, nombres, definition of done)
- [ ] Copiar el PRD #1 a `docs/prds/<dueño>/<modulo>/AAAA-MM-DD-<slug>.md`

## Fase 3 — Cerebro en Obsidian (en cada computador)

- [ ] Instalar Obsidian (obsidian.md)
- [ ] "Abrir carpeta como vault" → seleccionar `gps/docs/`
- [ ] Comitear `docs/.obsidian/` EXCEPTO workspace y cache:
  ```
  docs/.obsidian/workspace.json
  docs/.obsidian/workspace-mobile.json
  docs/.obsidian/cache/
  ```
- [ ] El compañero hace `git pull` y abre el mismo vault → configuración idéntica,
      sincronización por git

## Fase 4 — Zcode configurado (en cada computador)

- [ ] Instalar la skill `datacef-flujo-trabajo` en el entorno Zcode (capítulo 11 del PDF)
- [ ] `AGENTS.md` en la raíz (desde `REGLAS-AGENTE.md`) con las 4 reglas del ciclo,
      stack, comandos y zonas delicadas
- [ ] Probar el ciclo completo con una mini-funcionalidad del PRD #1

## Fase 5 — Primer ciclo completo (piloto)

- [ ] PRD #1 → rama → Zcode implementa con casos de prueba → pull request + resumen → merge
- [ ] Sesión de retroalimentación breve: ¿qué ajustamos de los templates?
- [ ] Commit final: proyecto listo para crecer con el modelo

## Criterio de "listo"

El proyecto está montado cuando una funcionalidad puede ir de idea → PRD → merge → resumen
sin salirse del sistema, y ambos sabemos dónde está cada cosa.
