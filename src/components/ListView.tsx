import {
  memo,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import { ArrowDownUp, Calendar, Check, ChevronDown, Clock, ListChecks, Plus, User, Zap } from "lucide-react";
import type { Doc } from "~/convex/_generated/dataModel";
import {
  AREAS,
  AREA_META,
  KANBAN_COLUMNS,
  STATUS_META,
  type Area,
} from "../lib/constants";
import { describeDue, describeSchedule } from "../lib/dates";
import { cn, isSuperUrgent } from "../lib/utils";
import {
  OlderTasksButton,
  RECENT_DONE_DAYS,
  useOlderTasks,
} from "../hooks/useOlderTasks";
import type { SubtaskCounts } from "../hooks/useSubtaskCounts";
import { StatusBadge } from "./Badges";
import { CompleteButton } from "./CompleteButton";
import { DueLabel } from "./DueLabel";
import { Popover, PopoverItem, PopoverLabel, optionButton } from "./Popover";
import { ProgressSlider } from "./TaskCard";
import { VIEW_ACTIONS_ID } from "./Toolbar";

type Task = Doc<"tasks">;

const SORTS = {
  estado: "Estado",
  entrega: "Fecha de entrega",
  recientes: "Última actualización",
} as const;
type Sort = keyof typeof SORTS;
const SORT_KEY = "lista-orden";

function loadSort(): Sort {
  try {
    const saved = localStorage.getItem(SORT_KEY);
    return saved && saved in SORTS ? (saved as Sort) : "estado";
  } catch {
    return "estado";
  }
}

const statusRank = (t: Task) => KANBAN_COLUMNS.indexOf(t.status);
const dueRank = (t: Task) => describeDue(t.dueDate)?.days ?? Infinity;

const COMPARE: Record<Sort, (a: Task, b: Task) => number> = {
  estado: (a, b) => statusRank(a) - statusRank(b) || a.order - b.order,
  // `||` y no una resta directa: Infinity - Infinity es NaN.
  entrega: (a, b) => {
    const x = dueRank(a);
    const y = dueRank(b);
    return (x === y ? 0 : x - y) || statusRank(a) - statusRank(b) || a.order - b.order;
  },
  recientes: (a, b) => b.updatedAt - a.updatedAt,
};

/** Completadas visibles al desplegar, y cuántas suma cada "Ver más". */
const DONE_PAGE = 20;

interface ListViewProps {
  tasks: Task[];
  /** Áreas ocultas en Configuración: solo aparecen si tienen algo que mostrar. */
  hiddenAreas: string[];
  /** Hay filtros activos: las áreas sin resultados sobran. */
  hideEmpty: boolean;
  counts: SubtaskCounts;
  onEditTask: (task: Task) => void;
  onNewTask: (area: Area) => void;
}

/** Vista Lista: una fila por tarea, agrupadas por área. */
export function ListView({
  tasks,
  hiddenAreas,
  hideEmpty,
  counts,
  onEditTask,
  onNewTask,
}: ListViewProps) {
  const [sort, setSort] = useState(loadSort);
  const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setActionsSlot(document.getElementById(VIEW_ACTIONS_ID)), []);

  function changeSort(next: Sort) {
    setSort(next);
    try {
      localStorage.setItem(SORT_KEY, next);
    } catch {
      /* sin almacenamiento: vale por esta visita */
    }
  }

  const byArea = useMemo(() => {
    const map = new Map<Area, { active: Task[]; done: Task[] }>();
    for (const a of AREAS) map.set(a, { active: [], done: [] });
    for (const t of tasks) {
      map.get(t.area)?.[t.status === "completado" ? "done" : "active"].push(t);
    }
    for (const { active, done } of map.values()) {
      // Las súper urgentes van primero con cualquier orden.
      active.sort(
        (a, b) =>
          Number(isSuperUrgent(b)) - Number(isSuperUrgent(a)) || COMPARE[sort](a, b),
      );
      done.sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0));
    }
    return map;
  }, [tasks, sort]);

  return (
    <div className="mx-auto max-w-[1400px] space-y-3">
      {actionsSlot &&
        createPortal(
          <Popover
            label={`Ordenar por: ${SORTS[sort]}`}
            triggerClassName={(open) => optionButton(open)}
            trigger={
              <>
                <ArrowDownUp className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{SORTS[sort]}</span>
              </>
            }
          >
            {(close) => (
              <>
                <PopoverLabel>Ordenar por</PopoverLabel>
                {(Object.keys(SORTS) as Sort[]).map((s) => (
                  <PopoverItem
                    key={s}
                    active={s === sort}
                    aria-pressed={s === sort}
                    onClick={() => {
                      changeSort(s);
                      close();
                    }}
                    aside={s === sort && <Check className="h-4 w-4 text-accent" />}
                  >
                    {SORTS[s]}
                  </PopoverItem>
                ))}
              </>
            )}
          </Popover>,
          actionsSlot,
        )}

      {AREAS.map((area) => {
        const { active, done } = byArea.get(area)!;
        const empty = active.length + done.length === 0;
        if (empty && (hideEmpty || hiddenAreas.includes(area))) return null;
        return (
          <AreaGroup
            key={area}
            area={area}
            active={active}
            done={done}
            expandDone={hideEmpty}
            counts={counts}
            onEditTask={onEditTask}
            onNewTask={onNewTask}
          />
        );
      })}
    </div>
  );
}

/** Grupo de un área: encabezado plegable, filas activas y completadas. */
function AreaGroup({
  area,
  active,
  done,
  expandDone,
  counts,
  onEditTask,
  onNewTask,
}: {
  area: Area;
  active: Task[];
  done: Task[];
  /** Al filtrar, una coincidencia completada no puede quedar escondida. */
  expandDone: boolean;
  counts: Record<string, { done: number; total: number }>;
  onEditTask: (t: Task) => void;
  onNewTask: (area: Area) => void;
}) {
  const [open, setOpen] = useState(true);
  const [showDone, setShowDone] = useState(false);
  const [limit, setLimit] = useState(DONE_PAGE);
  const meta = AREA_META[area];
  const doneOpen = showDone || expandDone;
  const { state: older } = useOlderTasks();
  const partial = older === "available" || older === "loading";

  const row = (task: Task) => (
    <TaskRow key={task._id} task={task} count={counts[task._id]} onOpen={onEditTask} />
  );

  return (
    <section className="card overflow-hidden">
      <div className="flex items-center gap-1 pr-2">
        <button
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2.5 text-left transition-colors hover:bg-panel2"
        >
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-faint transition-transform",
              !open && "-rotate-90",
            )}
          />
          <meta.Icon className="h-4 w-4 shrink-0" style={{ color: meta.tone }} />
          <h2 className="truncate font-display text-base font-semibold text-ink">
            {meta.label}
          </h2>
          <span className="shrink-0 text-xs tabular-nums text-mute">
            {active.length} {active.length === 1 ? "activa" : "activas"}
          </span>
        </button>
        <button
          onClick={() => onNewTask(area)}
          title={`Nueva tarea en ${meta.label}`}
          aria-label={`Nueva tarea en ${meta.label}`}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-el text-faint transition-colors hover:bg-panel2 hover:text-ink"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {open && (
        <div className="divide-y divide-line border-t border-line">
          {active.map(row)}
          {active.length === 0 && !doneOpen && (
            <p className="px-4 py-3 text-sm text-faint">Nada pendiente en esta área</p>
          )}
          {(done.length > 0 || partial) && !expandDone && (
            <button
              onClick={() => setShowDone((v) => !v)}
              aria-expanded={doneOpen}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-mute transition-colors hover:bg-panel2 hover:text-ink"
            >
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 text-faint transition-transform",
                  !doneOpen && "-rotate-90",
                )}
              />
              {done.length} {done.length === 1 ? "completada" : "completadas"}
              {partial && ` en los últimos ${RECENT_DONE_DAYS} días`}
            </button>
          )}
          {doneOpen && done.slice(0, limit).map(row)}
          {doneOpen && done.length > limit && (
            <button
              onClick={() => setLimit((n) => n + DONE_PAGE * 2)}
              className="w-full py-2 text-xs font-medium text-mute transition-colors hover:bg-panel2 hover:text-ink"
            >
              Ver más · quedan {done.length - limit}
            </button>
          )}
          {doneOpen && done.length <= limit && (
            <OlderTasksButton
              onRequest={() => setLimit((n) => n + DONE_PAGE * 2)}
              className="w-full py-2 text-xs font-medium text-mute transition-colors hover:bg-panel2 hover:text-ink"
            />
          )}
        </div>
      )}
    </section>
  );
}

/** Fila densa: completar · título y datos · progreso · estado. */
const TaskRow = memo(
  function TaskRow({
    task,
    count,
    onOpen,
  }: {
    task: Task;
    count?: { done: number; total: number };
    onOpen: (task: Task) => void;
  }) {
    const meta = STATUS_META[task.status];
    const isCompleted = task.status === "completado";
    const superUrgent = isSuperUrgent(task);

    return (
      <div
        onClick={() => onOpen(task)}
        style={{ "--tone": meta.tone } as CSSProperties}
        title={superUrgent ? "Súper urgente: ignora los filtros, siempre primera" : undefined}
        className={cn(
          "task-accent group relative grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-3 py-2 pl-4 transition-colors hover:bg-panel2 sm:grid-cols-[auto_minmax(0,1fr)_9rem_7rem]",
          isCompleted && "opacity-70 hover:opacity-100",
        )}
      >
        {superUrgent && <span aria-hidden className="su-ring z-[1]" />}

        <CompleteButton task={task} revealOnHover size="md" />

        <div className="min-w-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen(task);
            }}
            className={cn(
              "line-clamp-2 w-full text-left text-sm font-medium text-ink focus-visible:underline focus-visible:outline-none sm:line-clamp-1",
              isCompleted && "text-mute",
            )}
          >
            {task.title}
          </button>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-mute empty:hidden">
            {superUrgent && (
              <span className="su-tag">
                <Zap className="h-2.5 w-2.5" />
                Súper urgente
              </span>
            )}
            <DueLabel date={task.dueDate} done={isCompleted} />
            {task.scheduledDates && (
              <span
                className="inline-flex items-center gap-1"
                style={{ color: "var(--status-programado)" }}
                title={`Programada: ${task.scheduledDates}`}
              >
                <Calendar className="h-3 w-3" />
                {describeSchedule(task.scheduledDates)}
              </span>
            )}
            {count && count.total > 0 && (
              <span className="inline-flex items-center gap-1 tabular-nums" title="Checklist">
                <ListChecks className="h-3 w-3" />
                {count.done}/{count.total}
              </span>
            )}
            {task.estimate && task.estimate !== "por definir" && (
              <span className="inline-flex items-center gap-1" title="Estimación">
                <Clock className="h-3 w-3" />
                {task.estimate}
              </span>
            )}
            {task.requestedBy && (
              <span className="inline-flex items-center gap-1" title="Solicitada por">
                <User className="h-3 w-3" />
                {task.requestedBy}
              </span>
            )}
            {task.notes && (
              <span className="hidden max-w-[380px] truncate text-faint lg:inline">
                {task.notes}
              </span>
            )}
          </div>
        </div>

        <span className="justify-self-end sm:order-last">
          <meta.Icon
            className="h-4 w-4 sm:hidden"
            style={{ color: "var(--tone)" }}
            aria-label={meta.label}
          />
          <span className="hidden sm:inline">
            <StatusBadge status={task.status} size="xs" />
          </span>
        </span>

        {isCompleted ? (
          <span className="hidden sm:block" />
        ) : (
          <ProgressSlider
            task={task}
            className="col-span-2 col-start-2 sm:col-span-1 sm:col-start-auto"
          />
        )}
      </div>
    );
  },
  (a, b) =>
    a.task === b.task &&
    a.onOpen === b.onOpen &&
    a.count?.done === b.count?.done &&
    a.count?.total === b.count?.total,
);
