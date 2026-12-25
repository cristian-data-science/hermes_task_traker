/**
 * Vista "Agente": centro de mando de la delegación (solo web).
 *
 * El orden sigue lo que necesita de ti: primero lo que espera tu OK, después
 * lo que avanza solo, el historial y, plegada al final, la configuración. El
 * detalle de cada tarea vive en el panel de corridas (AgentRunsPanel).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery } from "convex/react";
import { CheckCheck, Circle, CircleDot } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "~/convex/_generated/api";
import { useAuth } from "../hooks/useAuth";
import { cn } from "../lib/utils";
import { AgentRunsPanel } from "./AgentRunsPanel";
import {
  AgentCard,
  queueReason,
  type BridgeStatus,
  type OverviewTask,
} from "./agent/AgentCard";
import { AgentConfig } from "./agent/AgentConfig";
import { AgentHistory } from "./agent/AgentHistory";

/** Una columna por grupo CON tareas: los vacíos no ocupan lugar. */
const GROUP_COLS = ["", "", "md:grid-cols-2", "md:grid-cols-2 xl:grid-cols-3"];

export function AgentView() {
  const { token } = useAuth();
  // Reloj local (30 s): los "hace X" y los motivos de cola avanzan solos sin
  // tocar Convex; también renueva el corte de "Hecho hoy" a medianoche.
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setClock(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const dayKey = new Date(clock).toDateString();
  const since = useMemo(() => {
    const d = new Date(dayKey);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }, [dayKey]);
  const overview = useQuery(
    api.agent.agentOverview,
    token ? { sessionToken: token, since } : "skip",
  );
  const bridge = useQuery(
    api.agent.bridgeStatus,
    token ? { sessionToken: token } : "skip",
  );
  const reviewResult = useMutation(api.agent.reviewResult);
  const approvePlan = useMutation(api.agent.approvePlan);
  const [panelTask, setPanelTask] = useState<OverviewTask | null>(null);

  // El ref corta el doble clic en el acto; el estado solo pinta el botón.
  const inFlight = useRef(new Set<string>());
  const [approving, setApproving] = useState<ReadonlySet<string>>(new Set());

  async function quickApprove(t: OverviewTask) {
    if (inFlight.current.has(t._id)) return;
    inFlight.current.add(t._id);
    setApproving(new Set(inFlight.current));
    try {
      if (t.agentState === "plan-para-aprobar") {
        await approvePlan({ sessionToken: token!, taskId: t._id });
        toast.success("Plan aprobado: la tarea pasa a ejecución");
      } else {
        await reviewResult({ sessionToken: token!, taskId: t._id, approve: true });
        toast.success("Aprobada: tarea completada");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo aprobar");
    } finally {
      inFlight.current.delete(t._id);
      setApproving(new Set(inFlight.current));
    }
  }

  const card = (t: OverviewTask) => (
    <AgentCard
      key={t._id}
      task={t}
      queueText={t.agentState === "encolada" ? queueReason(t, bridge) : undefined}
      approving={approving.has(t._id)}
      onOpen={() => setPanelTask(t)}
      onApprove={() => void quickApprove(t)}
    />
  );

  return (
    <div className="space-y-6">
      <BridgeStrip bridge={bridge} />

      {!overview || !bridge ? (
        <OverviewSkeleton />
      ) : (
        <>
          <Pipeline overview={overview} card={card} />
          <AgentHistory items={overview.history} onOpen={setPanelTask} />
        </>
      )}

      <AgentConfig />

      <AgentRunsPanel
        task={panelTask}
        open={!!panelTask}
        onClose={() => setPanelTask(null)}
      />
    </div>
  );
}

interface Overview {
  queue: OverviewTask[];
  working: OverviewTask[];
  review: OverviewTask[];
  done: OverviewTask[];
}

function Pipeline({
  overview,
  card,
}: {
  overview: Overview;
  card: (t: OverviewTask) => ReactNode;
}) {
  const { review, working, queue } = overview;
  const done = [...overview.done].sort(
    (a, b) => (b.completedAt ?? b.updatedAt) - (a.completedAt ?? a.updatedAt),
  );
  const groups = [
    { title: "En ejecución", items: working },
    { title: "En cola", items: queue },
    { title: "Hecho hoy", items: done },
  ].filter((g) => g.items.length > 0);

  return (
    <>
      {review.length > 0 ? (
        <section aria-label="Requiere tu OK">
          <h2 className="mb-3 font-display text-lg font-bold text-ink">
            Requiere tu OK{" "}
            <span className="font-semibold tabular-nums text-faint">{review.length}</span>
          </h2>
          {/* Con 4 van 2 y 2, para no dejar una suelta en la segunda fila. */}
          <ul
            className={cn(
              "grid gap-3 md:grid-cols-2",
              review.length !== 4 && "xl:grid-cols-3",
            )}
          >
            {review.map(card)}
          </ul>
        </section>
      ) : (
        <p className="flex items-center gap-2 text-sm text-mute">
          <CheckCheck
            className="h-4 w-4 shrink-0"
            style={{ color: "var(--status-completado)" }}
          />
          Nada espera tu OK
          {groups.length === 0 && ", y no hay delegaciones en curso ni terminadas hoy"}.
        </p>
      )}

      {groups.length > 0 && (
        <div className={cn("grid items-start gap-x-4 gap-y-5", GROUP_COLS[groups.length])}>
          {groups.map((g) => (
            <section key={g.title} aria-label={g.title} className="min-w-0">
              <h3 className="mb-2 text-sm font-semibold text-ink">
                {g.title}{" "}
                <span className="font-normal tabular-nums text-faint">{g.items.length}</span>
              </h3>
              <ul className="space-y-2">{g.items.map(card)}</ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

/** Estado del puente local, con anuncio accesible cuando cambia. */
function BridgeStrip({ bridge }: { bridge: BridgeStatus | undefined }) {
  const runs = bridge?.activeRuns ?? [];
  const claude = runs.filter(
    (r) => (r.agent ?? (r.model?.startsWith("claude:") ? "claude" : "zcode")) === "claude",
  ).length;
  const breakdown = [
    claude && `${claude} Claude`,
    runs.length - claude && `${runs.length - claude} ZCode`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      role="status"
      aria-atomic="true"
      className="flex min-h-10 flex-wrap items-center gap-x-2 gap-y-1 rounded-el border-el border-line bg-panel px-3 py-2 text-xs"
    >
      {!bridge ? (
        <span className="text-mute">Consultando el estado del puente…</span>
      ) : bridge.active ? (
        <>
          <CircleDot className="h-4 w-4 shrink-0 text-emerald-500" />
          <span className="font-medium text-ink">Puente activo</span>
          <span className="text-mute">
            {runs.length === 0
              ? "sin corridas"
              : `${runs.length} ${runs.length === 1 ? "agente trabajando" : "agentes trabajando"} (${breakdown})`}
          </span>
        </>
      ) : (
        <>
          <Circle className="h-4 w-4 shrink-0 text-amber-500" />
          <span className="font-medium text-ink">Puente apagado</span>
          <span className="text-mute">
            Las tareas quedan en cola. Para encenderlo, ejecuta en tu PC{" "}
            <code className="rounded bg-panel2 px-1 py-0.5 font-mono text-[11px] text-ink">
              npm run agent-bridge:daemon
            </code>
          </span>
        </>
      )}
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div role="status" aria-label="Cargando las tareas del agente" className="animate-pulse space-y-6">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className={cn("h-40 rounded-el bg-panel2", i > 0 && "hidden md:block")} />
        ))}
      </div>
      <div className="h-56 rounded-el bg-panel2" />
    </div>
  );
}
