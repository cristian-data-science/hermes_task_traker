/**
 * Insights — el dataset de la vista de análisis global.
 *
 * ===== LA IDEA =====
 * Una sola query devuelve TODO lo que la vista necesita para el rango y el
 * área elegidos: tareas (recortadas), eventos de flujo, imprevistos,
 * dayItems y corridas del agente. La agregación (semanas, medianas,
 * correlaciones) vive en el CLIENTE con date-fns en hora local — mismo
 * patrón que catch-ups y panel Hoy: el backend nunca decide qué día es hoy
 * ni dónde empieza una semana.
 *
 * ===== FILTRO DE ÁREA =====
 * tasks y events se filtran por área (events guarda snapshot de área al
 * momento del evento). Los imprevistos y dayItems NO se filtran: los
 * imprevistos no tienen área (son globales por naturaleza) y el plan-vs-real
 * del día mezcla áreas a propósito. Las corridas del agente sí siguen a su
 * tarea: horas y éxito hablan de la misma área que "cerradas por el agente".
 *
 * ===== PERÍODO ANTERIOR =====
 * Para comparar, el cliente pide el rango DOBLE (`from` = inicio del período
 * anterior) y lo parte él. Así una sola lectura sirve para ambos períodos y
 * los argumentos no cambian.
 *
 * ===== VOLUMEN =====
 * Uso unipersonal: del orden de miles de filas como peor caso en "todo el
 * histórico". Si algún día pesa, la agregación de tiempos por estado baja
 * al backend; hoy no lo justifica.
 */

import { query, type QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { requireAuth } from "./authGuard";
import { SETTINGS_KEY_HIDDEN_AREAS } from "./clickupConfig";

const sessionArg = { sessionToken: v.string() };

/** Kinds de evento que alimentan métricas de flujo (el resto no aporta). */
const FLOW_KINDS = new Set([
  "created",
  "status",
  "completed",
  "reopened",
  "deleted",
]);

/** Estados de una corrida: recorrerlos permite leer por rango con `by_state`. */
const RUN_STATES = [
  "planificando",
  "plan-para-aprobar",
  "despachada",
  "trabajando",
  "iterando",
  "pregunta",
  "para-revision",
  "hecho",
  "error",
  "cancelada",
] as const satisfies readonly Doc<"agentRuns">["state"][];

/**
 * Lee las áreas ocultas (`ui.hiddenAreas`, el mismo setting que oculta
 * chips/columnas en el tablero). Ocultar un área tiene que ocultarla DE
 * TODOS LADOS — Insights incluido (pedido explícito de Cris).
 */
async function getHiddenAreas(ctx: QueryCtx): Promise<Set<string>> {
  const row = await ctx.db
    .query("settings")
    .withIndex("by_key", (q) => q.eq("key", SETTINGS_KEY_HIDDEN_AREAS))
    .first();
  if (!row?.value) return new Set();
  try {
    const parsed: unknown = JSON.parse(row.value);
    return new Set(
      Array.isArray(parsed) ? parsed.filter((a): a is string => typeof a === "string") : [],
    );
  } catch {
    return new Set();
  }
}

export const dataset = query({
  args: {
    ...sessionArg,
    /** Inicio del rango (ms, hora local del cliente). */
    from: v.number(),
    /** Fin del rango (ms, exclusivo). `from = 0` + `to = Date.now()` = todo. */
    to: v.number(),
    /** "all" o un área concreta para filtrar tasks/events. */
    area: v.union(
      v.literal("all"),
      v.literal("patagonia"),
      v.literal("datacef"),
      v.literal("personal"),
    ),
  },
  handler: async (ctx, { sessionToken, from, to, area }) => {
    await requireAuth(ctx, sessionToken);
    const hidden = await getHiddenAreas(ctx);

    // ---- Tareas: todas las activas + las borradas dentro del rango ------
    // (las borradas antes del rango no aportan nada a las métricas).
    // Las áreas OCULTAS se excluyen siempre: ocultar un área tiene que
    // ocultarla de Insights también (pedido explícito de Cris).
    const allTasks = await ctx.db.query("tasks").collect();
    const allById = new Map(allTasks.map((t) => [t._id, t]));
    const tasks = allTasks
      .filter((t) => !hidden.has(t.area))
      .filter((t) => area === "all" || t.area === area)
      .filter(
        // Vive, o murió/nació dentro del rango: la tarea que se completó
        // hace 2 meses pero sigue viva TAMBIÉN cuenta (backlog aging).
        (t) =>
          t.deletedAt === undefined ||
          (t.deletedAt >= from && t.deletedAt < to),
      )
      .map((t) => ({
        id: t._id,
        title: t.title,
        area: t.area,
        status: t.status,
        taskType: t.taskType ?? null,
        executor: t.executor ?? null,
        createdAt: t.createdAt,
        completedAt: t.completedAt ?? null,
        updatedAt: t.updatedAt,
        deletedAt: t.deletedAt ?? null,
        dueDate: t.dueDate ?? null,
        requestedBy: t.requestedBy ?? null,
        clickupId: t.clickupId ?? null,
        clickupDetached: t.clickupDetached === true,
        clickupProject: t.clickupPath?.listName ?? null,
      }));

    const taskIds = new Set(tasks.map((t) => t.id));

    // ---- Events del rango (solo flujo, solo de estas tareas) ------------
    const eventsRows = await ctx.db
      .query("events")
      .withIndex("by_at", (q) => q.gte("at", from).lt("at", to))
      .collect();
    const events = eventsRows
      .filter((e) => FLOW_KINDS.has(e.kind))
      .filter((e) => taskIds.has(e.taskId))
      .map((e) => ({
        taskId: e.taskId,
        kind: e.kind as string,
        at: e.at,
        from: e.fromStatus ?? null,
        to: e.toStatus ?? null,
      }));

    // ---- Imprevistos + dayItems del rango (sin filtro de área) ----------
    const impRows = await ctx.db
      .query("imprevistos")
      .withIndex("by_day", (q) => q.gte("day", from).lt("day", to))
      .collect();
    const imprevistos = impRows
      .filter((r) => r.deletedAt === undefined)
      .map((r) => ({
        id: r._id,
        title: r.title,
        day: r.day,
        resolvedAt: r.resolvedAt ?? null,
        promotedAt: r.promotedAt ?? null,
        promotedTaskId: r.promotedTaskId ?? null,
        // Se resuelve aquí porque `tasks` viene filtrado por área: sin esto, un
        // imprevisto promovido a otra área figuraba como no resuelto.
        promotedDoneAt: r.promotedTaskId
          ? (allById.get(r.promotedTaskId)?.completedAt ?? null)
          : null,
      }));

    const dayItems = (
      await ctx.db
        .query("dayItems")
        .withIndex("by_day", (q) => q.gte("day", from).lt("day", to))
        .collect()
    ).map((r) => ({ taskId: r.taskId, day: r.day }));

    // ---- Corridas del agente (duración/éxito; el taskId ata a la tarea) --
    // Por índice: cada corrida pesa (bitácora, plan, resumen) y antes se leían
    // todas las de la historia para quedarse con las del rango.
    const runsRows = (
      await Promise.all(
        RUN_STATES.map((state) =>
          ctx.db
            .query("agentRuns")
            .withIndex("by_state", (q) =>
              q.eq("state", state).gte("startedAt", from).lt("startedAt", to),
            )
            .collect(),
        ),
      )
    ).flat();
    const agentRuns = runsRows
      .filter((r) => {
        const t = allById.get(r.taskId);
        if (!t) return area === "all";
        return !hidden.has(t.area) && (area === "all" || t.area === area);
      })
      .sort((a, b) => a.startedAt - b.startedAt)
      .map((r) => ({
        taskId: r.taskId,
        model: r.model ?? null,
        startedAt: r.startedAt,
        endedAt: r.endedAt ?? null,
        state: r.state as string,
        exitCode: r.exitCode ?? null,
      }));

    return { tasks, events, imprevistos, dayItems, agentRuns };
  },
});
