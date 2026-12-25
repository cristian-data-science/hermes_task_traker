/**
 * Catch-up por pines.
 *
 * Durante la semana se pinean tareas (`tasks.toggleCatchupFlag`); la vista
 * muestra solo esas. `finish` guarda lo conversado, limpia los pines y deja en
 * cada tarea la fecha (`lastCatchupAt`), para saber después si ya estuvo.
 */

import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { requireAuth } from "./authGuard";

const sessionArg = { sessionToken: v.string() };

/** Catch-ups que devuelve el historial (un año de reuniones semanales). */
const HISTORY_MAX = 52;

/** Un tema tal como quedó al terminar. Incluye lo necesario para deshacer. */
interface CoveredItem {
  taskId: Id<"tasks">;
  title: string;
  status: string;
  note?: string;
  flaggedAt?: number;
  /** `lastCatchupAt` que tenía la tarea antes de este catch-up. */
  previousAt?: number;
}

interface Snapshot {
  v: 2;
  items: CoveredItem[];
}

/** Cierres anteriores a los pines: resumen de toda la semana. */
interface LegacySnapshot {
  v?: undefined;
  done?: { title: string }[];
  talkingPoints?: { title: string; note?: string | null }[];
}

/** Devuelve null si está corrupto: una fila mala no tumba el historial. */
function parseSnapshot(raw: string): Snapshot | LegacySnapshot | null {
  try {
    return JSON.parse(raw) as Snapshot | LegacySnapshot | null;
  } catch {
    return null;
  }
}

/** Termina el catch-up: lo registra y limpia todos los pines. */
export const finish = mutation({
  args: sessionArg,
  handler: async (ctx, { sessionToken }) => {
    await requireAuth(ctx, sessionToken);
    const pinned = (
      await ctx.db
        .query("tasks")
        .withIndex("by_catchup_flag", (q) => q.eq("catchupFlag", true))
        .collect()
    ).filter((t) => t.deletedAt === undefined);
    if (pinned.length === 0) throw new Error("No hay tareas pineadas");

    const now = Date.now();
    const snapshot: Snapshot = {
      v: 2,
      items: pinned.map((t) => ({
        taskId: t._id,
        title: t.title,
        status: t.status,
        note: t.catchupNote,
        flaggedAt: t.catchupFlaggedAt,
        previousAt: t.lastCatchupAt,
      })),
    };
    const id = await ctx.db.insert("catchups", {
      weekStart: now,
      weekEnd: now,
      closedAt: now,
      snapshot: JSON.stringify(snapshot),
      commitments: [],
      createdAt: now,
      updatedAt: now,
    });
    // Sin `updatedAt`: haber conversado una tarea no es haberla editado.
    for (const t of pinned) {
      await ctx.db.patch(t._id, {
        catchupFlag: undefined,
        catchupNote: undefined,
        catchupFlaggedAt: undefined,
        lastCatchupAt: now,
      });
    }
    return id;
  },
});

/** Deshace `finish`: devuelve pines, notas y fechas, y borra el registro. */
export const undoFinish = mutation({
  args: { ...sessionArg, id: v.id("catchups") },
  handler: async (ctx, { sessionToken, id }) => {
    await requireAuth(ctx, sessionToken);
    const row = await ctx.db.get(id);
    if (!row) return;
    const snapshot = parseSnapshot(row.snapshot);
    if (snapshot?.v !== 2) throw new Error("Este catch-up no se puede deshacer");

    for (const item of snapshot.items) {
      const task = await ctx.db.get(item.taskId);
      // Si pasó por un catch-up posterior, manda ese.
      if (!task || task.lastCatchupAt !== row.closedAt) continue;
      await ctx.db.patch(task._id, {
        lastCatchupAt: item.previousAt,
        // Si se volvió a pinear mientras tanto, se respeta el pin nuevo.
        ...(task.catchupFlag
          ? {}
          : {
              catchupFlag: true,
              catchupNote: item.note,
              catchupFlaggedAt: item.flaggedAt,
            }),
      });
    }
    await ctx.db.delete(id);
  },
});

/** Catch-ups terminados, del más reciente al más antiguo. */
export const history = query({
  args: sessionArg,
  handler: async (ctx, { sessionToken }) => {
    await requireAuth(ctx, sessionToken);
    const rows = await ctx.db
      .query("catchups")
      .withIndex("by_weekStart")
      .order("desc")
      .take(HISTORY_MAX);

    return rows.map((row) => {
      const snap = parseSnapshot(row.snapshot);
      const line = (t: { title: string; note?: string | null }) => ({
        title: t.title,
        note: t.note ?? null,
      });
      const sections =
        snap?.v === 2
          ? [
              {
                title: "Completado",
                items: snap.items.filter((i) => i.status === "completado").map(line),
              },
              {
                title: "Abierto",
                items: snap.items.filter((i) => i.status !== "completado").map(line),
              },
            ]
          : [
              { title: "Para conversar", items: (snap?.talkingPoints ?? []).map(line) },
              { title: "Completado", items: (snap?.done ?? []).map(line) },
              {
                title: "Compromisos",
                items: row.commitments.map((c) => ({ title: c.text, note: null })),
              },
            ];
      return {
        id: row._id,
        closedAt: row.closedAt,
        notes: row.notes ?? null,
        sections: sections.filter((s) => s.items.length > 0),
      };
    });
  },
});
