import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
import { useMutation } from "convex/react";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  ListChecks,
  Unlink,
  User,
  Zap,
} from "lucide-react";
import type { Doc } from "~/convex/_generated/dataModel";
import { api } from "~/convex/_generated/api";
import { Ago } from "./Ago";
import { CompleteButton } from "./CompleteButton";
import { CatchupPinButton } from "./CatchupPinButton";
import { DueLabel } from "./DueLabel";
import { describeSchedule } from "../lib/dates";
import {
  AGENT_STATE_META,
  AREA_META,
  EXECUTOR_META,
  isDelegatedExecutor,
  type AgentState,
} from "../lib/constants";
import {
  AGENT_UI_ENABLED,
  agentModelLabel,
  cn,
  formatRelative,
  isSuperUrgent,
  statusTone,
} from "../lib/utils";
import { useAuth } from "../hooks/useAuth";

/** Slider rápido de progreso 0-100 (guarda al soltar). */
export function ProgressSlider({
  task,
  className,
}: {
  task: Doc<"tasks">;
  className?: string;
}) {
  const update = useMutation(api.tasks.update);
  const { token } = useAuth();
  const [val, setVal] = useState(task.progress ?? 0);
  /**
   * true mientras el usuario está arrastrando. Bloquea la sincronización desde
   * el servidor: `task.progress` es una query reactiva de Convex y puede
   * cambiar en medio del gesto (otro dispositivo, o el recálculo automático al
   * tildar una subtarea), lo que hacía saltar el slider bajo el dedo.
   */
  const dragging = useRef(false);

  useEffect(() => {
    if (dragging.current) return;
    setVal(task.progress ?? 0);
  }, [task.progress]);

  function commit() {
    dragging.current = false;
    const saved = task.progress ?? 0;
    if (val === saved) return;
    update({ id: task._id, progress: val, sessionToken: token! }).catch((err) => {
      if (import.meta.env.DEV) console.error("[progress]", err);
      setVal(saved);
      toast.error("No se pudo guardar el progreso");
    });
  }

  return (
    <div
      // data-no-dnd: los sensores custom ignoran los eventos de esta zona,
      // así arrastrar el slider no arrastra la tarjeta del kanban.
      data-no-dnd
      data-empty={val === 0 || undefined}
      className={cn("progress flex items-center gap-2", className)}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={val}
        onPointerDown={() => {
          dragging.current = true;
        }}
        onChange={(e) => setVal(Number(e.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
        aria-label={`Progreso de ${task.title}`}
        className="pct-slider min-w-0 flex-1 touch-none"
        style={{ "--pct": `${val}%` } as CSSProperties}
      />
      <span className="progress-value w-9 shrink-0 text-right text-[11px] font-semibold tabular-nums text-mute">
        {val}%
      </span>
    </div>
  );
}

interface TaskCardProps {
  task: Doc<"tasks">;
  subtaskCount?: { done: number; total: number };
  /**
   * Ubicación dentro del proyecto ("FASE 1 › Correcciones"). La pinta el
   * Kanban cuando agrupa por proyecto: el encabezado dice de qué proyecto es
   * y esto precisa de qué cuelga dentro.
   */
  subtitle?: string;
  onOpen?: (task: Doc<"tasks">) => void;
}

/**
 * Tarjeta del tablero. Regla: muestra solo lo que distingue a ESTA tarea. El
 * estado ya lo dice la columna, y los valores por defecto (la ejecuta Cris,
 * progreso 0 %) no se escriben.
 */
export const TaskCard = memo(
  function TaskCard({ task, subtaskCount, subtitle, onOpen }: TaskCardProps) {
    const isCompleted = task.status === "completado";
    const superUrgent = isSuperUrgent(task);
    const area = AREA_META[task.area];

    return (
      <div
        style={{ "--tone": statusTone(task.status) } as CSSProperties}
        onClick={() => onOpen?.(task)}
        title={
          superUrgent
            ? "Súper urgente: ignora los filtros, siempre primera"
            : undefined
        }
        className={cn(
          "card task-accent group relative cursor-pointer overflow-hidden py-2.5 pl-3.5 pr-3 transition-[border-color,background-color] hover:border-line2 hover:bg-panel2",
          isCompleted && "opacity-70 hover:opacity-100",
        )}
      >
        {/* Borde holográfico RGB: span dedicado para no pisar el ::before de
            task-accent. Ver .su-ring en index.css. */}
        {superUrgent && <span aria-hidden className="su-ring" />}

        <div className="flex min-h-6 items-center gap-2 text-[11px] font-medium">
          <span
            className="inline-flex min-w-0 items-center gap-1 truncate"
            style={{ color: area.tone }}
          >
            <area.Icon className="h-3 w-3 shrink-0" />
            {area.label}
          </span>
          {superUrgent && (
            <span className="su-tag">
              <Zap className="h-2.5 w-2.5" />
              Súper urgente
            </span>
          )}
          <span className="ml-auto flex shrink-0 items-center gap-1">
            <CatchupPinButton task={task} revealOnHover />
            <CompleteButton task={task} revealOnHover />
          </span>
        </div>

        {subtitle && (
          <p className="truncate text-[11px] leading-tight text-faint" title={subtitle}>
            {subtitle}
          </p>
        )}

        <h3
          className={cn(
            "mt-0.5 break-words text-sm font-semibold leading-snug text-ink",
            isCompleted && "line-clamp-2 font-medium text-mute",
          )}
        >
          {/* Alcanzable con teclado: el contenedor sortable ya usa Enter y
              Espacio para arrastrar. */}
          {onOpen ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpen(task);
              }}
              onKeyDown={(e) => e.stopPropagation()}
              className="text-left focus-visible:underline focus-visible:outline-none"
            >
              {task.title}
            </button>
          ) : (
            task.title
          )}
        </h3>

        <AgentLine task={task} />
        <MetaRow task={task} subtaskCount={subtaskCount} isCompleted={isCompleted} />
        {!isCompleted && <ProgressSlider task={task} className="card-progress" />}
      </div>
    );
  },
  (a, b) =>
    a.task === b.task &&
    a.subtitle === b.subtitle &&
    a.onOpen === b.onOpen &&
    a.subtaskCount?.done === b.subtaskCount?.done &&
    a.subtaskCount?.total === b.subtaskCount?.total,
);

/** Estado de la delegación y último paso del agente en vivo (solo web). */
function AgentLine({ task }: { task: Doc<"tasks"> }) {
  if (!AGENT_UI_ENABLED || !isDelegatedExecutor(task.executor) || !task.agentState)
    return null;
  const st = AGENT_STATE_META[task.agentState as AgentState];
  if (!st) return null;
  const agent = EXECUTOR_META[task.executor].label.replace(" Code", "");
  const model = agentModelLabel(task.model);
  const live =
    task.agentLastStep &&
    ["despachada", "trabajando", "iterando", "pregunta"].includes(task.agentState);

  return (
    <div className="mt-2 rounded-el bg-panel2/60 px-2 py-1.5 text-[11px]">
      <p
        className="flex items-center gap-1.5"
        title={[agent, model, task.workspacePath].filter(Boolean).join(" · ")}
      >
        <st.Icon
          className={cn("h-3 w-3 shrink-0", st.pulse && "animate-pulse")}
          style={{ color: st.tone }}
        />
        <span className="shrink-0 font-semibold" style={{ color: st.tone }}>
          {st.label}
        </span>
        <span className="min-w-0 truncate text-mute">
          {[agent, model].filter(Boolean).join(" · ")}
        </span>
      </p>
      {live && (
        <p className="mt-1 flex gap-1 text-mute" title={task.agentLastStep}>
          {task.agentPlanTotal ? (
            <span className="shrink-0 font-semibold">
              {task.agentStepIndex ?? "?"}/{task.agentPlanTotal}
            </span>
          ) : null}
          <span className="min-w-0 flex-1 truncate">{task.agentLastStep}</span>
          {task.agentLastStepAt && (
            <span className="shrink-0 text-faint">
              <Ago ms={task.agentLastStepAt} />
            </span>
          )}
        </p>
      )}
    </div>
  );
}

/** ¿El responsable de ClickUp es el dueño del tablero? Entonces no aporta. */
const isOwner = (name: string) => /^cris/i.test(name.trim());

function MetaRow({
  task,
  subtaskCount,
  isCompleted,
}: {
  task: Doc<"tasks">;
  subtaskCount?: { done: number; total: number };
  isCompleted: boolean;
}) {
  // Toda tarea con clickupId se puede abrir aunque no tenga la URL guardada
  // (filas viejas, o creaciones cuyo _markSynced quedó corto).
  const clickupHref = task.clickupDetached
    ? undefined
    : (task.clickupUrl ??
      (task.clickupId ? `https://app.clickup.com/t/${task.clickupId}` : undefined));
  const hasSubs = !!subtaskCount && subtaskCount.total > 0;
  const assignee =
    task.clickupAssignee && !isOwner(task.clickupAssignee)
      ? task.clickupAssignee
      : task.executor === "claw"
        ? EXECUTOR_META.claw.label
        : undefined;

  return (
    <div className="mt-1.5 flex min-h-5 flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-mute empty:hidden">
      {isCompleted && task.completedAt ? (
        <span
          className="inline-flex items-center gap-1"
          style={{ color: "var(--status-completado)" }}
        >
          <CheckCircle2 className="h-3 w-3" />
          {formatRelative(task.completedAt)}
        </span>
      ) : (
        <DueLabel date={task.dueDate} done={isCompleted} />
      )}

      {!isCompleted && task.scheduledDates && (
        <span
          className="inline-flex items-center gap-1"
          style={{ color: "var(--status-programado)" }}
          title={`Programada: ${task.scheduledDates}`}
        >
          <Calendar className="h-3 w-3" />
          {describeSchedule(task.scheduledDates)}
        </span>
      )}

      {!isCompleted && task.standbyFrom && (
        <span className="inline-flex items-center gap-1" title="En standby desde">
          <Clock className="h-3 w-3" />
          desde {task.standbyFrom}
        </span>
      )}

      {hasSubs && (
        <span
          className="inline-flex items-center gap-1 tabular-nums"
          style={
            subtaskCount.done === subtaskCount.total
              ? { color: "var(--status-completado)" }
              : undefined
          }
          title="Checklist"
        >
          <ListChecks className="h-3 w-3" />
          {subtaskCount.done}/{subtaskCount.total}
        </span>
      )}

      {task.estimate && task.estimate !== "por definir" && (
        <span className="inline-flex items-center gap-1" title="Estimación">
          <Clock className="h-3 w-3" />
          {task.estimate}
        </span>
      )}

      {assignee && (
        <span className="inline-flex items-center gap-1" title={`Responsable: ${assignee}`}>
          <User className="h-3 w-3" />
          {assignee}
        </span>
      )}

      {/* Vínculo con ClickUp: link, error o desvinculada. */}
      {clickupHref ? (
        <a
          href={clickupHref}
          target="_blank"
          rel="noopener noreferrer"
          data-no-dnd
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          title={
            task.clickupSyncError
              ? `ClickUp: error de sync — ${task.clickupSyncError}`
              : "Abrir en ClickUp"
          }
          className={cn(
            "inline-flex items-center gap-1 rounded-el underline-offset-2 hover:underline",
            task.clickupSyncError ? "text-danger" : "hover:text-accent",
          )}
        >
          {task.clickupSyncError ? (
            <AlertTriangle className="h-3 w-3" />
          ) : (
            <ExternalLink className="h-3 w-3" />
          )}
          ClickUp
        </a>
      ) : task.clickupDetached ? (
        <span
          className="inline-flex items-center gap-1 text-faint"
          title="Desvinculada de ClickUp: ya no se sincroniza, y eliminarla aquí no la borra allá."
        >
          <Unlink className="h-3 w-3" />
          Desvinculada
        </span>
      ) : task.clickupSyncError ? (
        // Creación en ClickUp que falló (todavía sin URL): sin esta rama el
        // error quedaría invisible.
        <span
          className="inline-flex items-center gap-1 text-danger"
          title={`No se pudo crear en ClickUp — ${task.clickupSyncError}`}
        >
          <AlertTriangle className="h-3 w-3" />
          Sync fallida
        </span>
      ) : task.area === "patagonia" && !isCompleted ? (
        // Solo en Patagonia, donde lo normal es que sí esté en ClickUp.
        <span className="text-faint" title="Solo en Hermes: no se sincroniza con ClickUp">
          Local
        </span>
      ) : null}
    </div>
  );
}
