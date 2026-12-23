# PRD: [Título corto de la funcionalidad]

| Campo | Valor |
|---|---|
| Fecha | AAAA-MM-DD |
| Dueño | Cristian / Fernando |
| Módulo | [módulo o zona del proyecto] |
| Estado | borrador → listo → en desarrollo → hecho |
| Rama / PR | feat/[dueño]/[slug] · PR #[N] |
| PRDs relacionados | [[link-wikilink]] u otros |

---

## 1. Problema

[2-4 líneas. Qué problema real existe, de quién es, y cómo se manifiesta hoy.]

## 2. Para quién (persona concreta)

> Este feature es para **[nombre/rol]**, que [situación]. Hoy tiene que [lo que hace hoy],
> y eso le provoca [dolor]. Después de este feature, [resultado esperado].

(Construir para una persona concreta, no para "los usuarios" en general.)

## 3. User journey (paso a paso)

1. [Persona] entra a [pantalla/flujo].
2. Hace [acción].
3. El sistema [respuesta].
4. Termina cuando [condición de éxito].

## 4. Alcance

**Sí incluye:**
- [capacidad 1]
- [capacidad 2]

**No incluye (qué NO hacemos y por qué):**
- [lo que queda fuera — tan importante como lo que entra]

## 5. Diseño técnico (diagrama)

```
[entrada / pantalla] ──> [proceso / servicio] ──> [salida / datos]
       │                        │
       └── [validaciones]       └── [efectos secundarios]
```

- Tablas/entidades tocadas: [...]
- Servicios/APIs tocadas: [...]
- Impacto en otros módulos: [ninguno / cuáles y por qué]

## 6. Casos de prueba (mínimo 10 — el agente los expandirá a 50)

- [ ] Caso feliz: [descripción + resultado esperado]
- [ ] Borde: [dato vacío, 0, máximo]
- [ ] Error: [qué pasa si falla X]
- [ ] Permisos: [quién puede / quién no]
- [ ] Regresión: [qué funcionalidad existente podría romperse]

## 7. Criterios de aceptación (definition of done)

- [ ] Production-ready: sin errores en consola, probado en navegador con datos reales
- [ ] Todos los casos de prueba pasan
- [ ] Resumen post-implementación escrito en `docs/resumenes/`
- [ ] `00-INDICE.md` y `brain/` actualizados

## 8. Riesgos y preguntas abiertas

- [riesgo + cómo se mitiga]
- [pregunta para Fernando/Cristian + quién responde]
