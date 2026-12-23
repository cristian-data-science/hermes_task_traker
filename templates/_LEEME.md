# LEEME — Índice de Templates (el molde de los moldes)

Cada template es un **molde base**: se copia al proyecto, se renombra y se rellena.
Nunca se parte de una página en blanco.

## Regla de oro

> Antes de crear cualquier documento en un proyecto, mira esta tabla y copia el template.
> Si ningún template calza, propón uno nuevo aquí (ese es el camino para que el sistema crezca).

## Dónde vive cada documento en un proyecto

```
<proyecto>/
└── docs/
    ├── 00-INDICE.md                 ← copia de INDICE-CEREBRO.md (portada del vault)
    ├── brain/
    │   ├── decisiones.md            ← se acumulan DECISION.md (uno debajo de otro)
    │   ├── aprendizajes.md          ← se acumulan APRENDIZAJE.md
    │   ├── convenciones.md          ← copia de CONVENCIONES.md (1 por proyecto)
    │   └── runbooks.md              ← se acumulan RUNBOOK.md
    ├── prds/
    │   ├── cristian/                ← PRDs de Cristian (una carpeta por módulo)
    │   └── fernando/                ← PRDs de Fernando
    ├── resumenes/                   ← RESUMEN-POST-IMPLEMENTACION.md, uno por pull request
    └── notas/                       ← NOTA-RAPIDA.md (ideas previas al PRD)
```

## ¿Qué template uso y cuándo?

| Momento | Template | Resultado | Dónde queda |
|---|---|---|---|
| Quiero proponer una idea antes de la especificación | `NOTA-RAPIDA.md` | nota breve | `docs/notas/` |
| Vamos a implementar algo | `PRD.md` | especificación completa | `docs/prds/<dueño>/<módulo>/AAAA-MM-DD-<slug>.md` |
| El agente terminó un cambio | `RESUMEN-POST-IMPLEMENTACION.md` | qué/cómo/por qué | `docs/resumenes/AAAA-MM-DD-pr<N>-<slug>.md` (y en el cuerpo del pull request) |
| Tomamos una decisión de diseño/arquitectura | `DECISION.md` | registro de decisión | dentro de `docs/brain/decisiones.md` |
| Descubrimos algo que conviene repetir | `APRENDIZAJE.md` | aprendizaje + regla nueva | dentro de `docs/brain/aprendizajes.md` |
| Hay un proceso repetible (despliegue, migración) | `RUNBOOK.md` | pasos copiables | dentro de `docs/brain/runbooks.md` |
| Creamos el proyecto o entra alguien nuevo | `CONVENCIONES.md` | reglas del proyecto | `docs/brain/convenciones.md` |
| Portada / índice del vault | `INDICE-CEREBRO.md` | mapa de todo | `docs/00-INDICE.md` |
| Empezamos un proyecto de cero | `CHECKLIST-SETUP-PROYECTO-NUEVO.md` | proyecto andando | lista de verificación de una vez |
| Adoptamos el modelo en un proyecto que ya existe | `CHECKLIST-ADOPCION-PROYECTO-EXISTENTE.md` | adopción sin reorganizar todo | lista de verificación de una vez |
| Configuramos Zcode en un proyecto | `REGLAS-AGENTE.md` | contenido para `AGENTS.md` | raíz del repo |

Nota: la **skill de Zcode** (`datacef-flujo-trabajo`) no es un template de proyecto: se
instala una vez en cada entorno Zcode (ver `skill/` y el capítulo 11 del PDF).

## Convenciones de nombres (todos los proyectos)

- PRD: `AAAA-MM-DD-<slug>.md` → `2026-08-28-filtro-activo-historial.md`
- Resumen: `AAAA-MM-DD-pr<N>-<slug>.md` → `2026-08-29-pr147-filtro-activo.md`
- Rama: `feat/<cristian|fernando>/<slug>`
- Migraciones de BD: `AAAAMMDD_<inicial>_<slug>.sql` → `20260828_c_orden_trabajo.sql`
- Tags en Obsidian: `#modulo/<nombre>` y `#estado/<borrador|en-curso|hecho>`

## Reglas del sistema

1. **El PRD es anterior al código.** Si no hay PRD, la primera tarea es escribirlo.
2. **Un documento = un archivo copiado de aquí.** No se inventa estructura nueva por proyecto.
3. **Los templates también evolucionan:** si un template no sirve, se propone el cambio en
   este paquete (o en `docs/brain/convenciones.md` del proyecto) y se ajusta para ambos.
4. **Mínimo viable:** si algo no aplica, se borra la sección — no se deja en blanco.
