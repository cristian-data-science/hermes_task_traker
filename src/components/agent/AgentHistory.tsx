/**
 * Historial de delegaciones terminadas (hecho de días anteriores + canceladas),
 * de a 20 por página. Al tocar una fila se abre el panel de corridas.
 */
import { useState } from "react";
import { ChevronDown, ExternalLink, MessageCircle } from "lucide-react";
import { AGENT_STATE_META, type AgentState } from "../../lib/constants";
import { cn, deploymentParam, formatRelative } from "../../lib/utils";
import { useStoredOpen } from "./useStoredOpen";
import { agentLabelOf, clickupHrefOf, type OverviewTask } from "./AgentCard";

const PAGE_SIZE = 20;

export function AgentHistory({
  items,
  onOpen,
}: {
  items: OverviewTask[];
  onOpen: (t: OverviewTask) => void;
}) {
  const [open, toggle] = useStoredOpen("agent-history-open", true);
  const [page, setPage] = useState(0);
  if (items.length === 0) return null;

  const pages = Math.ceil(items.length / PAGE_SIZE);
  const safePage = Math.min(page, pages - 1);
  const visible = items.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  return (
    <section>
      <h3>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          className="mb-2 flex w-full items-center gap-2 text-left text-sm font-semibold text-ink"
        >
          <ChevronDown
            className={cn("h-4 w-4 shrink-0 text-faint transition-transform", open && "rotate-180")}
          />
          Historial
          <span className="font-normal tabular-nums text-faint">{items.length}</span>
        </button>
      </h3>
      {open && (
        <>
          <ul className="divide-y divide-line overflow-hidden rounded-el border-el border-line bg-panel">
            {visible.map((t) => (
              <HistoryRow key={t._id} task={t} onOpen={() => onOpen(t)} />
            ))}
          </ul>
          {pages > 1 && (
            <nav
              aria-label="Páginas del historial"
              className="mt-2 flex items-center justify-end gap-3 text-xs text-mute"
            >
              <button
                type="button"
                onClick={() => setPage(safePage - 1)}
                disabled={safePage === 0}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                Anterior
              </button>
              <span aria-live="polite" className="tabular-nums">
                {safePage + 1} de {pages}
              </span>
              <button
                type="button"
                onClick={() => setPage(safePage + 1)}
                disabled={safePage === pages - 1}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                Siguiente
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

/** Chat del PC contra la sesión exacta de la tarea (protocolo hermesagent://). */
function chatHrefOf(task: OverviewTask): string | undefined {
  if (!task.agentSessionId || !task.workspacePath) return undefined;
  const agent = task.executor === "claude" ? "claude" : "zcode";
  return `hermesagent://${agent}?path=${encodeURIComponent(task.workspacePath)}&session=${encodeURIComponent(task.agentSessionId)}&task=${encodeURIComponent(task._id)}&st=${encodeURIComponent(task.status ?? "")}&ag=${encodeURIComponent(task.agentState ?? "")}${deploymentParam()}`;
}

const LINK =
  "relative z-10 grid h-9 w-9 place-items-center rounded-el text-faint hover:bg-panel2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

/**
 * Teléfono: título en hasta dos líneas y los datos debajo. Escritorio: una
 * línea. Las columnas son de medida fija (salvo el título) porque cada fila es
 * su propia grilla: con columnas "auto" no se alinean entre sí.
 */
function HistoryRow({ task, onOpen }: { task: OverviewTask; onOpen: () => void }) {
  const meta = AGENT_STATE_META[(task.agentState ?? "hecho") as AgentState];
  const when = task.completedAt ?? task.updatedAt;
  const clickupHref = clickupHrefOf(task);
  const chatHref = chatHrefOf(task);
  return (
    <li className="relative grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-x-2.5 px-3 py-2 hover:bg-panel2 sm:grid-cols-[1.25rem_minmax(0,1fr)_6rem_7rem_4.75rem] sm:py-0.5 lg:grid-cols-[1.25rem_minmax(0,1fr)_14rem_6rem_7rem_4.75rem]">
      <meta.Icon className="h-4 w-4 self-start sm:self-center" style={{ color: meta.tone }} />
      <button
        type="button"
        onClick={onOpen}
        title={`${task.title} — ver las corridas`}
        className="col-span-2 min-w-0 text-left text-sm font-medium leading-snug text-ink after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-accent sm:col-span-1"
      >
        <span className="line-clamp-2 break-words sm:line-clamp-1">{task.title}</span>
      </button>
      <span className="hidden truncate text-xs text-faint lg:block">{agentLabelOf(task)}</span>
      <span className="col-start-2 text-xs text-mute sm:col-start-auto">
        {meta.label}
        <span className="text-faint sm:hidden"> · {formatRelative(when)}</span>
      </span>
      <span
        className="hidden text-right text-xs text-faint sm:block"
        title={new Date(when).toLocaleString("es-CL")}
      >
        {formatRelative(when)}
      </span>
      <span className="flex justify-end sm:grid sm:grid-cols-2">
        {chatHref ? (
          <a
            href={chatHref}
            title="Chatear con el agente en la sesión de esta tarea. La primera vez, marca «Permitir siempre» en el diálogo del navegador."
            aria-label={`Chatear con el agente: ${task.title}`}
            className={LINK}
          >
            <MessageCircle className="h-4 w-4" />
          </a>
        ) : (
          <span />
        )}
        {clickupHref && (
          <a
            href={clickupHref}
            target="_blank"
            rel="noopener noreferrer"
            title="Abrir en ClickUp"
            aria-label={`Abrir en ClickUp: ${task.title}`}
            className={LINK}
          >
            <ExternalLink className="h-4 w-4" />
          </a>
        )}
      </span>
    </li>
  );
}
