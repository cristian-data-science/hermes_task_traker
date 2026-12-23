# Convenciones del proyecto: [nombre del proyecto]

*(Un solo archivo por proyecto. Es el "contrato" entre Cristian y Fernando: si algo no está
aquí, no es regla. Se actualiza por PR como cualquier archivo.)*

## Dueños de módulos

| Ruta / módulo | Dueño |
|---|---|
| [ruta/módulo A] | Cristian |
| [ruta/módulo B] | Fernando |
| [zona compartida: services/, BD, auth] | ambos — ver reglas abajo |

## Reglas de la zona compartida

1. Cambios en zona compartida se avisan antes: nota en `00-INDICE.md` o PRD conjunto.
2. Migraciones de BD numeradas: `AAAAMMDD_<inicial>_<slug>.sql` y nunca se edita una ya aplicada.
3. Si tu módulo necesita datos del módulo del otro, el contrato (tabla, campos, servicio)
   se documenta aquí con wikilink a los PRDs correspondientes.

## Nombres

- Ramas: `feat/<cristian|fernando>/<slug>`
- PRDs: `AAAA-MM-DD-<slug>.md` en `docs/prds/<dueño>/<módulo>/`
- Resúmenes: `AAAA-MM-DD-pr<N>-<slug>.md`
- Tags: `#modulo/<nombre>`, `#estado/<borrador|en-curso|hecho>`

## Stack y comandos base

- [lenguaje / framework / BD / hosting]
- Instalar: `comando`
- Correr en local: `comando`
- Correr tests: `comando`
- Deploy: `comando` (o link al runbook)

## Definición de "production-ready" (igual para los dos)

- Sin errores en consola del navegador ni en logs del servidor
- Probado en navegador con datos reales, en los flujos del PRD
- Casos de prueba del PRD pasando
- Resumen post-implementación escrito
