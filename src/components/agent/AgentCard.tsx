/**
 * Tarjeta de una delegación en la vista Agente. Muestra solo lo que ayuda a
 * decidir; el detalle (corridas, plan, pasos) vive en AgentRunsPanel, que se
 * abre desde el título o desde el botón de la tarjeta.
 */
import type { FunctionReturnType } from "convex/server";
import { Check, ExternalLink, Folder, Loader2, MessageCircle } from "lucide-react";
import type { Doc } from "~/convex/_generated/dataModel";
import { api } from "~/convex/_generated/api";
import {
  AGENT_STATE_META,
  EXECUTOR_META,
  TASK_TYPE_META,
  isDelegatedExecutor,
  type AgentState,
  type TaskType,
} from "../../lib/constants";
import { agentModelLabel, cn, formatAgo } from "../../lib/utils";

export type OverviewTask = Doc<"tasks">;

/** Enlace a ClickUp, salvo que la tarea ya no le pertenezca (desvinculada). */
export function clickupHrefOf(task: OverviewTask): string | undefined {
  if (task.clickupDetached) return undefined;
  return (
    task.clickupUrl ??
    (task.clickupId ? `https://app.clickup.com/t/${task.clickupId}` : undefined)
  );
}

/** "Claude Code · Opus 5.5 Medium". */
export function agentLabelOf(task: OverviewTask): string {
  const meta = isDelegatedExecutor(task.executor)
    ? EXECUTOR_META[task.executor]
    : EXECUTOR_META.zcode;
  return [meta.label, agentModelLabel(task.model)].filter(Boolean).join(" · ");
}

export type BridgeStatus = FunctionReturnType<typeof api.agent.bridgeStatus>;

/**
 * Por qué una tarea encolada todavía no arranca, con la MISMA regla del
 * puente (canDispatch en dispatcher.mjs) y los datos del heartbeat que ya se
 * escribe cada 60 s (sin lecturas ni escrituras nuevas a Convex).
 */
export function queueReason(task: OverviewTask, bridge: BridgeStatus | undefined): string {
  if (!bridge?.active) return "Esperando al puente (está apagado: enciéndelo en tu PC)";
  const blocked = (bridge.blocked ?? []).find((b) => b.taskId === task._id);
  if (blocked && blocked.until > Date.now()) {
    const min = Math.max(1, Math.round((blocked.until - Date.now()) / 60000));
    return `No se pudo despachar: ${blocked.reason} · reintento en ${min} min`;
  }
  const agent = task.executor === "claude" ? "claude" : "zcode";
  const runs = bridge.activeRuns ?? [];
  const laneOf = (r: (typeof runs)[number]) =>
    r.agent ?? (r.model?.startsWith("claude:") ? "claude" : "zcode");
  const lane = runs.filter((r) => laneOf(r) === agent);
  const titles = lane.map((r) => `"${r.title}"`).join(", ");
  const limits = bridge.limits;
  if (agent === "claude") {
    const max = limits?.claude ?? 1;
    if (lane.length >= max)
      return `Esperando espacio para Claude (${lane.length} de ${max} ocupados: ${titles})`;
  } else {
    const def = limits?.zcodeDefaultModel ?? "";
    const effective = task.model || def;
    const max = limits?.zcodeDefault ?? 2;
    if (lane.length > 0 && def && (effective !== def || lane.some((r) => r.model !== def)))
      return `Esperando: ZCode con otro modelo corre solo (hay ${lane.length} corrida${lane.length > 1 ? "s" : ""}: ${titles})`;
    if (lane.length >= max)
      return `Esperando espacio en ZCode (${lane.length} de ${max} ocupados: ${titles})`;
  }
  return "A punto de arrancar…";
}

/** Texto central de la tarjeta: qué pasa o qué se espera de ti. */
function bodyOf(task: OverviewTask, state: AgentState, queueText?: string): string | null {
  switch (state) {
    case "encolada":
      return queueText ?? "Esperando al puente…";
    case "planificando":
      return "Armando el plan en modo solo lectura.";
    case "despachada":
    case "trabajando":
    case "iterando":
      return task.agentLastStep ?? null;
    case "plan-para-aprobar":
      return "El plan está listo. Revísalo y apruébalo, o pide cambios.";
    case "pregunta":
      // El puente antepone una marca técnica, como "[sin-carpeta]".
      return task.agentQuestion?.replace(/^\[[a-z-]+\]\s*/i, "") ?? "El agente necesita una respuesta.";
    case "para-revision":
      return task.agentLastStep ?? "El agente terminó y espera tu OK.";
    case "error":
      return "La corrida falló. Revisa el detalle y reintenta.";
    default:
      return null;
  }
}

/** Botón que abre el panel, con el nombre de lo que se va a hacer allí. */
const OPEN_LABEL: Partial<Record<AgentState, string>> = {
  "plan-para-aprobar": "Ver plan",
  pregunta: "Responder",
  "para-revision": "Ver resultado",
  error: "Ver detalle",
};

export function AgentCard({
  task,
  queueText,
  approving = false,
  onOpen,
  onApprove,
}: {
  task: OverviewTask;
  queueText?: string;
  approving?: boolean;
  onOpen: () => void;
  onApprove?: () => void;
}) {
  const state = (task.agentState ?? "encolada") as AgentState;
  const meta = AGENT_STATE_META[state];
  const typeMeta = task.taskType ? TASK_TYPE_META[task.taskType as TaskType] : null;
  const openLabel = OPEN_LABEL[state];
  const needsYou = !!openLabel;
  const running = ["planificando", "despachada", "trabajando", "iterando"].includes(state);
  const body = bodyOf(task, state, queueText);
  const clickupHref = clickupHrefOf(task);
  const agent = isDelegatedExecutor(task.executor)
    ? EXECUTOR_META[task.executor]
    : EXECUTOR_META.zcode;
  const folder = task.workspacePath?.split(/[\\/]/).filter(Boolean).pop();
  const canApprove = state === "para-revision" || state === "plan-para-aprobar";
  const at = running ? (task.agentLastStepAt ?? task.updatedAt) : task.updatedAt;

  return (
    <li
      className={cn(
        "relative flex flex-col rounded-el border-el border-line bg-panel text-left transition-colors hover:bg-panel2",
        needsYou ? "p-4" : "px-3 py-2.5",
      )}
      style={{ borderLeftWidth: "3px", borderLeftColor: meta.tone }}
    >
      {/* El estado se nombra solo donde el título del grupo no lo dice ya. El
          tono va en el ícono: como texto no llega a contraste AA. */}
      {(needsYou || running) && (
        <div className="mb-1.5 flex items-center gap-1.5 text-xs">
          <meta.Icon
            className={cn("h-4 w-4 shrink-0", state === "trabajando" && "animate-spin")}
            style={{ color: meta.tone }}
          />
          <span className="font-semibold text-ink">{meta.label}</span>
          {running && task.agentPlanTotal ? (
            <span className="text-mute">
              · paso {task.agentStepIndex ?? "?"} de {task.agentPlanTotal}
            </span>
          ) : null}
          <Ago at={at} />
        </div>
      )}

      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={onOpen}
          className={cn(
            "min-w-0 flex-1 text-left font-semibold leading-snug text-ink after:absolute after:inset-0 after:rounded-el focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-accent",
            needsYou ? "text-[15px]" : "text-sm",
          )}
        >
          <span className="line-clamp-2 break-words">{task.title}</span>
        </button>
        {!needsYou && !running && <Ago at={task.completedAt ?? at} />}
      </div>

      {body && (
        <p
          className={cn(
            "mt-1.5 break-words leading-snug text-mute",
            needsYou ? "line-clamp-3 text-sm" : "line-clamp-2 text-xs",
          )}
          title={body}
        >
          {body}
        </p>
      )}

      <div
        className={cn(
          "mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-faint",
          needsYou && "mb-3",
        )}
      >
        <span className="inline-flex items-center gap-1">
          <agent.Icon className={cn("h-3 w-3 shrink-0", agent.color)} />
          {agentLabelOf(task)}
        </span>
        {typeMeta && <span>{typeMeta.label}</span>}
        {folder && (
          <span className="inline-flex min-w-0 items-center gap-1" title={task.workspacePath}>
            <Folder className="h-3 w-3 shrink-0" />
            <span className="truncate">{folder}</span>
          </span>
        )}
        {task.notifyWhatsapp && task.notifyWhatsapp !== "off" && (
          <span
            className="inline-flex items-center gap-1"
            title={`Avisos por WhatsApp: ${task.notifyWhatsapp === "final" ? "solo el resultado" : "periódicos"}`}
          >
            <MessageCircle className="h-3 w-3 shrink-0" />
            {task.notifyWhatsapp === "final" ? "Avisa al final" : "Avisos periódicos"}
          </span>
        )}
        {clickupHref && (
          <a
            href={clickupHref}
            target="_blank"
            rel="noopener noreferrer"
            title="Abrir esta tarea en ClickUp"
            className="relative z-10 inline-flex items-center gap-1 underline-offset-2 hover:text-ink hover:underline"
          >
            <ExternalLink className="h-3 w-3 shrink-0" />
            ClickUp
          </a>
        )}
      </div>

      {needsYou && (
        <div className="relative z-10 mt-auto flex flex-wrap gap-2">
          {canApprove && onApprove && (
            <button
              type="button"
              onClick={onApprove}
              disabled={approving}
              aria-label={`${state === "plan-para-aprobar" ? "Aprobar plan" : "Aprobar"}: ${task.title}`}
              className="btn-primary min-h-10 whitespace-nowrap px-3 py-1.5 text-xs"
            >
              {approving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              {state === "plan-para-aprobar" ? "Aprobar plan" : "Aprobar"}
            </button>
          )}
          <button
            type="button"
            onClick={onOpen}
            aria-label={`${openLabel}: ${task.title}`}
            className={cn(
              "min-h-10 whitespace-nowrap px-3 py-1.5 text-xs",
              state === "pregunta" ? "btn-primary" : "btn-secondary",
            )}
          >
            {openLabel}
          </button>
        </div>
      )}
    </li>
  );
}

function Ago({ at }: { at: number }) {
  return (
    <span
      className="ml-auto shrink-0 whitespace-nowrap pt-px text-[11px] text-faint"
      title={new Date(at).toLocaleString("es-CL")}
    >
      {formatAgo(at)}
    </span>
  );
}
