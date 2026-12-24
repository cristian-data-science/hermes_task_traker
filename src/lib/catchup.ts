import type { Doc } from "~/convex/_generated/dataModel";
import { STATUS_META, type Status } from "./constants";

type Task = Doc<"tasks">;

const DAY_MS = 86_400_000;

/** Cubre "la semana pasada" aunque una reunión se corra o se salte un día. */
const RECENT_DAYS = 14;

/** Área de la que se sugieren completadas sin pin (la de la reunión). */
const SUGGESTED_AREA = "patagonia";

/** Lo abierto se lee en este orden: lo que está en marcha primero. */
const OPEN_ORDER: Status[] = [
  "en-curso",
  "urgente",
  "standby",
  "programado",
  "pendiente",
];

/** "16 dic" o, con día de la semana, "mar 16 dic". */
export function shortDate(ms: number, weekday = false): string {
  return new Date(ms)
    .toLocaleDateString("es-CL", {
      ...(weekday ? { weekday: "short" } : {}),
      day: "numeric",
      month: "short",
    })
    .replace(/[.,]/g, "");
}

/** ¿Estuvo en un catch-up hace poco? Es lo que se avisa en la tarjeta. */
export function wasRecentlyCovered(task: Task): boolean {
  return (
    task.lastCatchupAt !== undefined &&
    Date.now() - task.lastCatchupAt < RECENT_DAYS * DAY_MS
  );
}

/** Proyecto y carpeta de ClickUp: "Ley de Datos › Correcciones". */
export function placeOf(task: Task): string {
  const parts = [
    task.clickupPath?.listName?.trim(),
    ...(task.clickupPath?.ancestors ?? []),
  ].filter(Boolean);
  return parts.length <= 2
    ? parts.join(" › ")
    : `${parts[0]} › … › ${parts[parts.length - 1]}`;
}

export interface CatchupData {
  done: Task[];
  open: Task[];
  /** Completadas desde el último catch-up que no tienen pin. */
  unpinnedDone: Task[];
  /** Cuándo terminó el último catch-up, si hubo. */
  lastAt: number | null;
}

/** Arma el catch-up con las tareas que la app ya tiene cargadas. */
export function buildCatchup(tasks: Task[]): CatchupData {
  const lastAt = tasks.reduce((max, t) => Math.max(max, t.lastCatchupAt ?? 0), 0);
  const since = lastAt || Date.now() - 7 * DAY_MS;
  const newestDone = (a: Task, b: Task) => (b.completedAt ?? 0) - (a.completedAt ?? 0);
  const pinned = tasks.filter((t) => t.catchupFlag);
  return {
    done: pinned.filter((t) => t.status === "completado").sort(newestDone),
    open: pinned
      .filter((t) => t.status !== "completado")
      .sort(
        (a, b) =>
          OPEN_ORDER.indexOf(a.status) - OPEN_ORDER.indexOf(b.status) ||
          (a.catchupFlaggedAt ?? 0) - (b.catchupFlaggedAt ?? 0),
      ),
    unpinnedDone: tasks
      .filter(
        (t) =>
          !t.catchupFlag &&
          t.status === "completado" &&
          t.area === SUGGESTED_AREA &&
          (t.completedAt ?? 0) >= since,
      )
      .sort(newestDone),
    lastAt: lastAt || null,
  };
}

/** Texto plano para pegar en un chat o correo. */
export function catchupText({ done, open }: CatchupData): string {
  const line = (t: Task, extra: string) => {
    const place = placeOf(t);
    const note = t.catchupNote?.trim();
    return `- ${t.title}${extra}${place ? ` — ${place}` : ""}${note ? `\n  ${note}` : ""}`;
  };
  const blocks = [`CATCH-UP · ${shortDate(Date.now(), true)}`];
  if (done.length > 0)
    blocks.push(["Completado", ...done.map((t) => line(t, ""))].join("\n"));
  if (open.length > 0)
    blocks.push(
      ["Abierto", ...open.map((t) => line(t, ` (${STATUS_META[t.status].label})`))].join("\n"),
    );
  return blocks.join("\n\n") + "\n";
}
