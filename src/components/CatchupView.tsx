import { useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCheck,
  ChevronDown,
  Copy,
  History,
  Loader2,
  Pin,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import type { Doc } from "~/convex/_generated/dataModel";
import { api } from "~/convex/_generated/api";
import { useAuth } from "../hooks/useAuth";
import { buildCatchup, catchupText, placeOf, shortDate } from "../lib/catchup";
import { StatusBadge } from "./Badges";
import { CatchupPinButton } from "./CatchupPinButton";
import { CompleteButton } from "./CompleteButton";
import { DueLabel } from "./DueLabel";
import { showUndoToast } from "./UndoToast";

type Task = Doc<"tasks">;

interface CatchupViewProps {
  tasks: Task[];
  /** Cuándo terminó el último catch-up, si hubo. */
  lastAt: number | null;
  onEditTask: (task: Task) => void;
}

/**
 * Catch-up: las tareas pineadas, lo completado junto a lo abierto. "Terminar"
 * las guarda en el historial y deja los pines limpios para la próxima semana.
 */
export function CatchupView({ tasks, lastAt, onEditTask }: CatchupViewProps) {
  const { token } = useAuth();
  const finish = useMutation(api.catchups.finish);
  const undoFinish = useMutation(api.catchups.undoFinish);
  const [finishing, setFinishing] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const data = useMemo(() => buildCatchup(tasks, lastAt), [tasks, lastAt]);
  const { done, open, unpinnedDone } = data;
  const total = done.length + open.length;

  async function handleFinish() {
    if (!token || finishing) return;
    setFinishing(true);
    try {
      const id = await finish({ sessionToken: token });
      showUndoToast(
        "Catch-up terminado",
        total === 1 ? "1 pin limpio" : `${total} pines limpios`,
        async () => {
          try {
            await undoFinish({ sessionToken: token, id });
            toast.success("Pines restaurados");
          } catch (e) {
            if (import.meta.env.DEV) console.error("[undoFinish]", e);
            toast.error("No se pudo deshacer");
          }
        },
        10_000,
      );
    } catch (e) {
      if (import.meta.env.DEV) console.error("[finish]", e);
      toast.error("No se pudo terminar el catch-up");
    } finally {
      setFinishing(false);
    }
  }

  function copy() {
    navigator.clipboard
      .writeText(catchupText(data))
      .then(() => toast.success("Catch-up copiado"))
      .catch(() => toast.error("No se pudo copiar al portapapeles"));
  }

  return (
    <div className="mx-auto max-w-[860px] pb-16">
      <header className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-[240px] flex-1">
          <h2 className="font-display text-lg font-bold text-ink">Catch-up</h2>
          <p className="text-xs text-mute">
            {total === 1 ? "1 tarea pineada" : `${total} tareas pineadas`}
            {lastAt && ` · último: ${shortDate(lastAt, true)}`}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="btn-ghost p-2"
            title="Catch-ups anteriores"
            aria-label="Catch-ups anteriores"
          >
            <History className="h-4 w-4" />
          </button>
          {total > 0 && (
            <>
              <button
                type="button"
                onClick={copy}
                className="btn-ghost p-2"
                title="Copiar como texto"
                aria-label="Copiar como texto"
              >
                <Copy className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void handleFinish()}
                disabled={finishing}
                title="Guarda lo conversado y limpia todos los pines"
                className="btn btn-primary gap-1.5 text-sm"
              >
                {finishing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCheck className="h-4 w-4" />
                )}
                Terminar catch-up
              </button>
            </>
          )}
        </div>
      </header>

      {total === 0 && (
        <div className="rounded-el-lg border-el border-dashed border-line px-6 py-10 text-center">
          <Pin className="mx-auto h-5 w-5 text-faint" />
          <p className="mt-2 text-sm font-semibold text-ink">
            Nada pineado para el próximo catch-up
          </p>
          <p className="mt-1 text-sm text-mute">
            Usa el pin de una tarjeta y la tarea aparecerá aquí.
          </p>
        </div>
      )}

      <Section title="Completado" tasks={done} onEditTask={onEditTask} />
      <Section title="Abierto" tasks={open} onEditTask={onEditTask} />

      {unpinnedDone.length > 0 && (
        <details className="group/more mt-6">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-sm text-mute hover:text-ink [&::-webkit-details-marker]:hidden">
            <ChevronDown className="h-4 w-4 -rotate-90 transition-transform group-open/more:rotate-0" />
            {unpinnedDone.length === 1
              ? "1 completada sin pin"
              : `${unpinnedDone.length} completadas sin pin`}
            {lastAt ? " desde el último catch-up" : " en los últimos 7 días"}
          </summary>
          <TaskList tasks={unpinnedDone} onEditTask={onEditTask} />
        </details>
      )}

      <AnimatePresence>
        {historyOpen && <HistoryDrawer onClose={() => setHistoryOpen(false)} />}
      </AnimatePresence>
    </div>
  );
}

function Section({
  title,
  tasks,
  onEditTask,
}: {
  title: string;
  tasks: Task[];
  onEditTask: (task: Task) => void;
}) {
  if (tasks.length === 0) return null;
  return (
    <section aria-label={title} className="mb-6">
      <h3 className="font-display text-sm font-bold text-ink">
        {title}{" "}
        <span className="font-semibold tabular-nums text-faint">{tasks.length}</span>
      </h3>
      <TaskList tasks={tasks} onEditTask={onEditTask} />
    </section>
  );
}

function TaskList({
  tasks,
  onEditTask,
}: {
  tasks: Task[];
  onEditTask: (task: Task) => void;
}) {
  return (
    <ul className="mt-2 overflow-hidden rounded-el-lg border-el border-line bg-panel shadow-el">
      {tasks.map((task) => (
        <TaskRow key={task._id} task={task} onEditTask={onEditTask} />
      ))}
    </ul>
  );
}

function TaskRow({
  task,
  onEditTask,
}: {
  task: Task;
  onEditTask: (task: Task) => void;
}) {
  const completed = task.status === "completado";
  const place = placeOf(task);
  return (
    <li className="flex items-start gap-3 border-b border-line px-3 py-3 last:border-0 hover:bg-panel2 sm:px-4">
      <CompleteButton task={task} />
      <button
        type="button"
        onClick={() => onEditTask(task)}
        className="group/row min-w-0 flex-1 text-left focus-visible:outline-none"
      >
        <span className="block break-words text-[15px] font-semibold leading-snug text-ink group-focus-visible/row:underline">
          {task.title}
        </span>
        {task.catchupNote && (
          <span className="mt-1 block whitespace-pre-line break-words text-sm leading-snug text-mute">
            {task.catchupNote}
          </span>
        )}
        <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-faint">
          {completed
            ? task.completedAt && <span>Completada {shortDate(task.completedAt, true)}</span>
            : <StatusBadge status={task.status} size="xs" />}
          {place && <span className="min-w-0 break-words">{place}</span>}
          {!completed && <DueLabel date={task.dueDate} />}
          {task.lastCatchupAt && (
            <span className="inline-flex items-center gap-1 font-semibold text-mute">
              <History className="h-3 w-3 shrink-0" />
              Ya estuvo el {shortDate(task.lastCatchupAt, true)}
            </span>
          )}
        </span>
      </button>
      <CatchupPinButton task={task} hideLast />
    </li>
  );
}

/** Catch-ups terminados, en solo lectura. */
function HistoryDrawer({ onClose }: { onClose: () => void }) {
  const { token } = useAuth();
  const history = useQuery(
    api.catchups.history,
    token ? { sessionToken: token } : "skip",
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/50"
      onClick={onClose}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Catch-ups anteriores"
        initial={{ x: 320 }}
        animate={{ x: 0 }}
        exit={{ x: 320 }}
        transition={{ type: "spring", stiffness: 340, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-line bg-canvas shadow-el-lg"
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h3 className="font-display text-sm font-bold text-ink">
            Catch-ups anteriores
          </h3>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Cerrar"
            className="btn-ghost p-1.5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {!history ? (
            <Loader2 className="mx-auto my-12 h-5 w-5 animate-spin text-accent" />
          ) : history.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-mute">
              Aún no terminas ningún catch-up.
            </p>
          ) : (
            history.map((entry, i) => (
              <details
                key={entry.id}
                open={i === 0}
                className="group/entry rounded-el border-el border-line bg-panel"
              >
                <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-sm hover:bg-panel2 [&::-webkit-details-marker]:hidden">
                  <ChevronDown className="h-4 w-4 shrink-0 -rotate-90 text-faint transition-transform group-open/entry:rotate-0" />
                  <span className="shrink-0 font-semibold text-ink">
                    {shortDate(entry.closedAt, true)}
                  </span>
                  <span className="ml-auto text-right text-xs text-faint">
                    {entry.sections
                      .map((s) => `${s.title} ${s.items.length}`)
                      .join(" · ") || "Sin detalle"}
                  </span>
                </summary>
                <div className="space-y-3 border-t border-line px-3 py-3">
                  {entry.sections.map((section) => (
                    <div key={section.title}>
                      <h4 className="text-xs font-semibold text-mute">{section.title}</h4>
                      <ul className="mt-1 space-y-1.5">
                        {section.items.map((item, j) => (
                          <li key={j} className="break-words text-sm leading-snug text-ink">
                            {item.title}
                            {item.note && (
                              <span className="block text-xs text-mute">{item.note}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  {entry.notes && (
                    <p className="whitespace-pre-line break-words text-sm text-mute">
                      {entry.notes}
                    </p>
                  )}
                </div>
              </details>
            ))
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
