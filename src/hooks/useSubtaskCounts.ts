import { useMemo, useRef } from "react";
import { useQuery } from "convex/react";
import { api } from "~/convex/_generated/api";
import type { Doc, Id } from "~/convex/_generated/dataModel";
import { useAuth } from "./useAuth";

export type SubtaskCounts = Record<string, { done: number; total: number }>;

const EMPTY: SubtaskCounts = {};

/** Conteos de un grupo de tareas. Conserva los últimos mientras llegan otros. */
function useCounts(tasks: Doc<"tasks">[], enabled: boolean): SubtaskCounts {
  const { token } = useAuth();
  // Ordenados: el mismo conjunto es la misma consulta, venga como venga.
  const key = useMemo(() => tasks.map((t) => t._id).sort().join(), [tasks]);
  const taskIds = useMemo(() => (key ? (key.split(",") as Id<"tasks">[]) : []), [key]);
  const counts = useQuery(
    api.subtasks.countsFor,
    token && enabled && taskIds.length > 0 ? { sessionToken: token, taskIds } : "skip",
  );
  const last = useRef<SubtaskCounts>(EMPTY);
  if (taskIds.length === 0) last.current = EMPTY;
  else if (counts) last.current = counts;
  return last.current;
}

/**
 * Conteos de sub-tareas {done, total} por tarea, en dos consultas: pedir las
 * completadas anteriores no vuelve a leer las del tablero.
 */
export function useSubtaskCounts(
  recent: Doc<"tasks">[],
  older: Doc<"tasks">[],
  enabled: boolean,
): SubtaskCounts {
  const a = useCounts(recent, enabled);
  const b = useCounts(older, enabled);
  return useMemo(() => (b === EMPTY ? a : { ...b, ...a }), [a, b]);
}
