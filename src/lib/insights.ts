/**
 * Cálculo de Insights: funciones puras sobre `insights.dataset`, en hora local.
 *
 * El dataset puede traer más historia que el período mostrado (también trae el
 * anterior, para comparar), así que TODA métrica de período filtra por
 * [from, to). Las del backlog y ClickUp son fotos de hoy.
 */
import {
  addDays,
  addWeeks,
  differenceInCalendarDays,
  format,
  isSameDay,
  startOfDay,
  startOfWeek,
} from "date-fns";
import { es } from "date-fns/locale";
import type { FunctionReturnType } from "convex/server";
import type { api } from "~/convex/_generated/api";
import { AREAS, AREA_META, type Area } from "./constants";
import { parseTaskDates } from "./dates";

export type Dataset = FunctionReturnType<typeof api.insights.dataset>;
type TaskRow = Dataset["tasks"][number];

export type Period = "30" | "90" | "all";
export type AreaFilter = "all" | Area;

export interface Range {
  from: number;
  to: number;
  /** Inicio del período anterior de igual largo; null en "Todo". */
  prevFrom: number | null;
}

/** Fila de una lista de barras. */
export interface BarRow {
  label: string;
  value: number;
  /** Texto a la derecha de la barra; sin él se muestra `value`. */
  text?: string;
}

const STATUS_LABEL = {
  urgente: "Urgente",
  pendiente: "Pendiente",
  "en-curso": "En curso",
  standby: "Standby",
  programado: "Programado",
} as const;

const TYPE_LABEL: Record<string, string> = {
  reporte: "Reporte",
  desarrollo: "Desarrollo",
  analisis: "Análisis",
  ops: "Ops",
  correo: "Correo",
  otro: "Otro",
};

const EXECUTOR_LABEL: Record<string, string> = {
  cris: "Cris",
  claw: "Claw",
  zcode: "ZCode",
  claude: "Claude Code",
};

const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

/** Semanas visibles como máximo en los gráficos semanales. */
export const MAX_WEEKS = 16;

/** Desde cuántos imprevistos un día cuenta como ruidoso. */
const NOISY_FROM = 3;

export function rangeFor(period: Period, now = new Date()): Range {
  const to = startOfDay(addDays(now, 1));
  if (period === "all") return { from: 0, to: to.getTime(), prevFrom: null };
  const from = addDays(to, -Number(period));
  return {
    from: from.getTime(),
    to: to.getTime(),
    prevFrom: addDays(from, -Number(period)).getTime(),
  };
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function mean(values: number[]): number | null {
  return values.length === 0 ? null : values.reduce((s, v) => s + v, 0) / values.length;
}

const pct = (part: number, total: number): number | null =>
  total === 0 ? null : Math.round((part / total) * 100);

/** "2,5" / "46": un decimal como máximo, con coma. */
export const num = (n: number): string =>
  n.toLocaleString("es-CL", { maximumFractionDigits: 1 });

/** Agrupa, ordena de mayor a menor y rotula "12 · 30 %". */
function share(tasks: TaskRow[], labelOf: (t: TaskRow) => string): BarRow[] {
  const counts = new Map<string, number>();
  for (const t of tasks) counts.set(labelOf(t), (counts.get(labelOf(t)) ?? 0) + 1);
  return [...counts]
    .map(([label, value]) => ({ label, value, text: `${value} · ${pct(value, tasks.length)}\u00a0%` }))
    .sort((a, b) => b.value - a.value);
}

const cycleOf = (t: TaskRow) =>
  differenceInCalendarDays(new Date(t.completedAt!), new Date(t.createdAt));

function cycleBy(tasks: TaskRow[], labelOf: (t: TaskRow) => string): BarRow[] {
  const groups = new Map<string, number[]>();
  for (const t of tasks) {
    const list = groups.get(labelOf(t)) ?? [];
    list.push(cycleOf(t));
    groups.set(labelOf(t), list);
  }
  return [...groups]
    .map(([label, days]) => ({ label, value: median(days)! }))
    .map((r) => ({ ...r, text: `${num(r.value)} d` }))
    .sort((a, b) => b.value - a.value);
}

const areaLabel = (t: TaskRow) => AREA_META[t.area as Area]?.label ?? t.area;
const typeLabel = (t: TaskRow) =>
  t.taskType ? (TYPE_LABEL[t.taskType] ?? t.taskType) : "Sin tipo";
const weekOf = (ts: number) => startOfWeek(new Date(ts), { weekStartsOn: 1 }).getTime();

/**
 * Semanas consecutivas entre la primera con datos (o el inicio del período) y
 * la actual. Las semanas en cero se incluyen: omitirlas juntaba semanas lejanas.
 */
function weeksBetween(first: number, to: number): number[] {
  const out: number[] = [];
  const last = weekOf(to - 1);
  for (let w = weekOf(first); w <= last; w = addWeeks(w, 1).getTime()) out.push(w);
  return out.slice(-MAX_WEEKS);
}

const weekLabel = (w: number) => format(new Date(w), "d MMM", { locale: es });

/** Indicadores principales; se calculan igual para el período y el anterior. */
export function headline(data: Dataset, from: number, to: number) {
  const inRange = (t: number | null) => t !== null && t >= from && t < to;
  const completadas = data.tasks.filter((t) => inRange(t.completedAt));

  let onTime = 0;
  let late = 0;
  for (const t of completadas) {
    // Con varias fechas manda la última, igual que en las tarjetas.
    const due = parseTaskDates(t.dueDate).sort((a, b) => a.getTime() - b.getTime()).pop();
    if (!due) continue;
    if (startOfDay(new Date(t.completedAt!)) <= startOfDay(due)) onTime++;
    else late++;
  }

  const imprevistos = data.imprevistos.filter((i) => inRange(i.day));
  const sameDay = imprevistos.filter((i) => {
    const doneAt = i.promotedDoneAt ?? i.resolvedAt;
    return doneAt !== null && isSameDay(new Date(doneAt), new Date(i.day));
  }).length;

  return {
    completadas,
    cycle: median(completadas.map(cycleOf)),
    onTime,
    withDue: onTime + late,
    onTimePct: pct(onTime, onTime + late),
    imprevistos,
    sameDayPct: pct(sameDay, imprevistos.length),
  };
}

/**
 * ¿El período anterior está cubierto por la historia? Si la primera tarea es
 * posterior a su inicio, comparar daría una mejora inventada.
 */
export function hasPreviousPeriod(data: Dataset, prevFrom: number | null): boolean {
  return prevFrom !== null && data.tasks.some((t) => t.createdAt < prevFrom);
}

export function computeInsights(data: Dataset, from: number, to: number) {
  const inRange = (t: number | null) => t !== null && t >= from && t < to;
  const head = headline(data, from, to);
  const { completadas, imprevistos } = head;
  const creadas = data.tasks.filter((t) => inRange(t.createdAt));
  const taskById = new Map(data.tasks.map((t) => [t.id as string, t]));

  // ---- Flujo semanal ----
  const flowWeeks = new Map<number, { creadas: number; completadas: number }>();
  const starts = [...creadas.map((t) => t.createdAt), ...completadas.map((t) => t.completedAt!)];
  if (starts.length > 0) {
    // reduce y no Math.min(...): "Todo" puede superar el límite de argumentos.
    const first = from || starts.reduce((a, b) => Math.min(a, b));
    for (const w of weeksBetween(first, to)) flowWeeks.set(w, { creadas: 0, completadas: 0 });
    for (const t of creadas) {
      const w = flowWeeks.get(weekOf(t.createdAt));
      if (w) w.creadas++;
    }
    for (const t of completadas) {
      const w = flowWeeks.get(weekOf(t.completedAt!));
      if (w) w.completadas++;
    }
  }
  const flujo = [...flowWeeks].map(([w, v]) => ({ label: weekLabel(w), ...v }));

  // ---- Tiempo por estado, recortado al período ----
  const events = data.events.filter((e) => inRange(e.at));
  const byTask = new Map<string, typeof events>();
  for (const e of events) {
    const list = byTask.get(e.taskId) ?? [];
    list.push(e);
    byTask.set(e.taskId, list);
  }
  const stays = new Map<string, number[]>();
  const addStay = (state: string, ms: number) => {
    if (ms > 0) stays.set(state, [...(stays.get(state) ?? []), ms]);
  };
  const end = Math.min(to, Date.now());
  // Estado que cada tarea ya traía al empezar el período: es el origen de su
  // primer movimiento o, si no se movió, el actual. Cuenta desde `from`.
  if (from > 0) {
    for (const t of data.tasks) {
      if (t.createdAt >= from) continue;
      const list = byTask.get(t.id);
      const first = list?.reduce((a, b) => (b.at < a.at ? b : a));
      if (first) {
        if (first.from && first.from !== "completado") addStay(first.from, first.at - from);
      } else if (t.status !== "completado" && t.deletedAt === null) {
        addStay(t.status, end - from);
      }
    }
  }
  for (const list of byTask.values()) {
    list.sort((a, b) => a.at - b.at);
    list.forEach((e, i) => {
      if (e.kind === "completed" || e.kind === "deleted") return;
      const state = e.to ?? "pendiente";
      addStay(state, (list[i + 1]?.at ?? end) - e.at);
    });
  }
  const porEstado: BarRow[] = Object.entries(STATUS_LABEL)
    .filter(([s]) => stays.has(s))
    .map(([s, label]) => {
      const value = mean(stays.get(s)!)! / 86_400_000;
      return { label, value, text: `${num(value)} d` };
    })
    .sort((a, b) => b.value - a.value);

  // ---- Imprevistos ----
  const weekdayCounts = new Array<number>(7).fill(0);
  const perDay = new Map<number, number>();
  for (const i of imprevistos) {
    weekdayCounts[(new Date(i.day).getDay() + 6) % 7]++;
    perDay.set(i.day, (perDay.get(i.day) ?? 0) + 1);
  }
  const porDia: BarRow[] = WEEKDAYS.map((label, i) => ({ label, value: weekdayCounts[i] }))
    // El fin de semana solo aparece si hubo algo.
    .filter((r, i) => i < 5 || r.value > 0);
  const impWeeks = new Map<number, number>();
  if (imprevistos.length > 0) {
    const first = imprevistos.reduce((a, i) => Math.min(a, i.day), Infinity);
    for (const w of weeksBetween(first, to)) impWeeks.set(w, 0);
    for (const i of imprevistos) {
      const w = weekOf(i.day);
      if (impWeeks.has(w)) impWeeks.set(w, impWeeks.get(w)! + 1);
    }
  }
  const impSemanal = [...impWeeks].map(([w, value]) => ({ label: weekLabel(w), value }));

  // ---- Plan contra real ----
  // Incluye lo que se quitó del día: haberlo planeado también es un dato
  // (ver hoy.listRange). Las tareas eliminadas sí salen.
  const plan = new Map<number, { total: number; done: number }>();
  for (const item of data.dayItems) {
    const task = taskById.get(item.taskId);
    if (!inRange(item.day) || !task || task.deletedAt !== null) continue;
    const day = plan.get(item.day) ?? { total: 0, done: 0 };
    day.total++;
    if (task.status === "completado") day.done++;
    plan.set(item.day, day);
  }
  const calm: number[] = [];
  const noisy: number[] = [];
  let planTotal = 0;
  let planDone = 0;
  for (const [day, p] of plan) {
    planTotal += p.total;
    planDone += p.done;
    ((perDay.get(day) ?? 0) >= NOISY_FROM ? noisy : calm).push((p.done / p.total) * 100);
  }
  const calmPct = mean(calm);
  const noisyPct = mean(noisy);

  // ---- Agente ----
  const runs = data.agentRuns.filter((r) => inRange(r.startedAt));
  const ended = runs.filter((r) => r.endedAt !== null);
  // Una corrida exitosa termina en "para-revision" y se queda ahí aunque luego
  // apruebes la tarea: contar solo "hecho" daba un éxito cercano a cero.
  // Preguntas y canceladas no son ni éxito ni falla.
  const ok = ended.filter((r) =>
    ["para-revision", "plan-para-aprobar", "hecho"].includes(r.state),
  ).length;
  const failed = ended.filter((r) => r.state === "error").length;
  // La corrida que dejó una pregunta se cierra cuando respondes: su duración
  // incluye tu espera, no trabajo del agente.
  const worked = ended.filter((r) => r.state !== "pregunta");
  const byModel = new Map<string, number[]>();
  for (const r of worked) {
    const key = (r.model ?? "").split("/").pop() || "Sin modelo";
    byModel.set(key, [...(byModel.get(key) ?? []), r.endedAt! - r.startedAt]);
  }
  const modelos: BarRow[] = [...byModel]
    .map(([label, ms]) => ({
      label,
      value: ms.length,
      text: `${ms.length} · ${num(mean(ms)! / 60_000)} min c/u`,
    }))
    .sort((a, b) => b.value - a.value);

  // ---- Foto de hoy: backlog y ClickUp ----
  const vivas = data.tasks.filter((t) => t.deletedAt === null && t.status !== "completado");
  const age = (t: TaskRow) => differenceInCalendarDays(new Date(), new Date(t.createdAt));
  const backlog: BarRow[] = [
    { label: "Menos de 7 días", value: vivas.filter((t) => age(t) < 7).length },
    { label: "7 a 30 días", value: vivas.filter((t) => age(t) >= 7 && age(t) <= 30).length },
    { label: "Más de 30 días", value: vivas.filter((t) => age(t) > 30).length },
  ];
  const patagonia = data.tasks.filter((t) => t.area === "patagonia" && t.deletedAt === null);
  const linked = patagonia.filter((t) => t.clickupId !== null);
  const detached = linked.filter((t) => t.clickupDetached).length;

  return {
    ...head,
    creadas: creadas.length,
    flujo,
    ciclo: { porArea: cycleBy(completadas, areaLabel), porTipo: cycleBy(completadas, typeLabel) },
    porEstado,
    porArea: share(completadas, areaLabel),
    porTipo: share(completadas, typeLabel),
    porQuien: share(completadas, (t) =>
      t.executor ? (EXECUTOR_LABEL[t.executor] ?? t.executor) : "Sin asignar",
    ),
    porProyecto: share(
      completadas.filter((t) => t.clickupId !== null),
      (t) => t.clickupProject ?? "Sin proyecto",
    ).slice(0, 8),
    porDia,
    impSemanal,
    plan: { total: planTotal, done: planDone, pct: pct(planDone, planTotal) },
    ruido: {
      calmDays: calm.length,
      noisyDays: noisy.length,
      calmPct: calmPct === null ? null : Math.round(calmPct),
      noisyPct: noisyPct === null ? null : Math.round(noisyPct),
    },
    agente: {
      pctCerradas: pct(
        completadas.filter((t) => t.executor === "zcode" || t.executor === "claude").length,
        completadas.length,
      ),
      horas: worked.reduce((s, r) => s + (r.endedAt! - r.startedAt), 0) / 3_600_000,
      corridas: ended.length,
      exitoPct: pct(ok, ok + failed),
      modelos,
    },
    vivas: vivas.length,
    backlog,
    reabiertas: events.filter((e) => e.kind === "reopened").length,
    clickup: {
      total: patagonia.length,
      filas: [
        { label: "Sincronizadas", value: linked.length - detached },
        { label: "Desvinculadas", value: detached },
        { label: "Solo locales", value: patagonia.length - linked.length },
      ] satisfies BarRow[],
      pct: pct(linked.length - detached, patagonia.length),
    },
  };
}

export type Insights = ReturnType<typeof computeInsights>;

/** Áreas del filtro, sin las ocultas. */
export const visibleAreas = (hidden: ReadonlySet<string>): Area[] =>
  AREAS.filter((a) => !hidden.has(a));
