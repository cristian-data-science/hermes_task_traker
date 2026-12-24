/**
 * Delegación al agente dentro del TaskModal, agrupada por DIMENSIÓN (riel de
 * etiquetas a la izquierda): Cuenta → Modelo → Trabajo (tipo) → Carpeta
 * (registrada o propia + contexto) → Modo (autonomía, plan, git) → Avisos.
 * Cada grupo muestra SOLO la descripción de la opción elegida (una línea);
 * el resto vive en tooltips. Al editar una tarea ya delegada, el modal la
 * muestra plegada con AgentConfigSummary. Solo con ejecutor despachable y en
 * la web.
 *
 * Controlado desde TaskModal vía value/onChange para que hidrate/beba del
 * mismo borrador que el resto del formulario.
 */
import { useState, type ReactNode } from "react";
import { useMutation, useQuery } from "convex/react";
import toast from "react-hot-toast";
import { Circle, CircleDot, Rocket, Compass, RefreshCw, LogIn, Loader2 } from "lucide-react";
import { api } from "~/convex/_generated/api";
import { useAuth } from "../hooks/useAuth";
import { useNativePicker } from "../hooks/useNativePicker";
import {
  TASK_TYPES,
  TASK_TYPE_META,
  AUTONOMIES,
  AUTONOMY_META,
  GIT_STRATEGIES,
  GIT_STRATEGY_META,
  NOTIFY_MODES,
  NOTIFY_META,
  AREA_META,
  EXECUTOR_META,
  type TaskType,
  type Autonomy,
  type GitStrategy,
  type NotifyMode,
  type Area,
  type DelegatedExecutor,
} from "../lib/constants";
import {
  AGENT_UI_ENABLED,
  CLAUDE_EFFORTS,
  CLAUDE_EFFORT_LABEL,
  agentModelLabel,
  cn,
  composeClaudeModel,
  formatAgo,
  splitClaudeModel,
} from "../lib/utils";

export interface AgentConfig {
  taskType: TaskType | "";
  workspaceId: string;
  /** Modo carpeta customizada: opción B bajo el selector de registradas. */
  customMode: boolean;
  /** Carpeta customizada (ruta absoluta): el agente trabaja ahí SIN git. */
  customFolder: string;
  /** Adjuntos del modo custom: se COPIAN a customFolder al despachar. */
  customArchivos: string[];
  autonomy: Autonomy;
  model: string;
  /** Cuenta de Claude Code ("" = la default global). Solo executor claude. */
  claudeAccount: string;
  /** Estrategia Git (solo desarrollo): rama-pr default | main-directo; "solo-local" la fija el modo custom. */
  gitStrategy: GitStrategy;
  notifyWhatsapp: NotifyMode;
  /** Modo plan: primero planifica (solo lectura) y espera tu OK antes de ejecutar. */
  planMode: boolean;
}

export const EMPTY_AGENT_CONFIG: AgentConfig = {
  taskType: "",
  workspaceId: "",
  customMode: false,
  customFolder: "",
  customArchivos: [],
  autonomy: "supervisado",
  model: "",
  claudeAccount: "",
  gitStrategy: "rama-pr",
  notifyWhatsapp: "off",
  planMode: false,
};

export function agentConfigFromTask(t: {
  taskType?: string;
  workspaceId?: string;
  workspacePath?: string;
  autonomy?: string;
  model?: string;
  claudeAccount?: string;
  gitStrategy?: string;
  notifyWhatsapp?: string;
  planMode?: boolean;
  archivos?: string[];
}): AgentConfig {
  // Modo customizada: ruta suelta sin workspace registrado + estrategia
  // solo-local (la única que produce ese par hoy).
  const customMode = t.gitStrategy === "solo-local" && !t.workspaceId;
  return {
    taskType: (TASK_TYPES as readonly string[]).includes(t.taskType ?? "")
      ? (t.taskType as TaskType)
      : "",
    workspaceId: t.workspaceId ?? "",
    customMode,
    customFolder: customMode ? (t.workspacePath ?? "") : "",
    customArchivos: customMode ? (t.archivos ?? []) : [],
    autonomy: (AUTONOMIES as readonly string[]).includes(t.autonomy ?? "")
      ? (t.autonomy as Autonomy)
      : "supervisado",
    model: t.model ?? "",
    claudeAccount: t.claudeAccount ?? "",
    gitStrategy:
      t.gitStrategy === "main-directo" || t.gitStrategy === "solo-local"
        ? t.gitStrategy
        : "rama-pr",
    notifyWhatsapp: (NOTIFY_MODES as readonly string[]).includes(t.notifyWhatsapp ?? "")
      ? (t.notifyWhatsapp as NotifyMode)
      : "off",
    planMode: t.planMode === true,
  };
}

/** Ruta absoluta de la carpeta elegida (para mostrarla; el despacho valida en disco). */
function workspaceLabel(
  ws: { label: string; path: string; area: string; vcs: string } | undefined,
): string {
  if (!ws) return "";
  return `${ws.path} · ${ws.vcs === "git" ? "Git" : "local (sin git)"}`;
}

/**
 * Contexto adicional (solo lectura) colapsable: una carpeta DISTINTA de la
 * destino o archivos que están en otro lado del disco. Cerrado por defecto
 * para no sumar un tercer selector de carpeta al modal; si la tarea ya trae
 * contexto (edición), arranca abierto para no esconder contenido existente.
 */
function ContextoAdicional({
  count = 0,
  children,
}: {
  count?: number;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(count > 0);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title="Carpetas o archivos de otro lado del disco que el agente lee (solo lectura)"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-mute transition-colors hover:text-ink"
      >
        <span aria-hidden>{open ? "−" : "＋"}</span>
        Contexto adicional
        {count > 0 && <span className="text-[11px] font-normal text-faint">({count})</span>}
      </button>
      {open && <div className="mt-2">{children}</div>}
    </div>
  );
}

export function AgentDelegationSection({
  value,
  onChange,
  executor,
  contextSlot,
  contextCount = 0,
  correoOrigen = false,
}: {
  value: AgentConfig;
  onChange: (next: AgentConfig) => void;
  area: Area;
  /** Agente despachable elegido (ZCode o Claude Code). */
  executor: DelegatedExecutor;
  /** Bloque extra al final de la sección (respuesta del correo). */
  contextSlot?: ReactNode;
  /** Ítems de contexto ya elegidos (carpetas+archivos): arranca abierto si >0. */
  contextCount?: number;
  /** La tarea nació de un correo: habilita el tipo "Correo". */
  correoOrigen?: boolean;
}) {
  if (!AGENT_UI_ENABLED) return null;
  const { token } = useAuth();

  const workspaces =
    useQuery(
      api.agent.listWorkspaces,
      token ? { sessionToken: token } : "skip",
    ) ?? [];
  const bridge = useQuery(
    api.agent.bridgeStatus,
    token ? { sessionToken: token } : "skip",
  );

  // Picker nativo del modo customizada: carpeta (se puede crear en el
  // diálogo) + archivos que se copiarán adentro al despachar.
  const picker = useNativePicker(
    (kind, paths) => {
      if (!paths.length) return;
      if (kind === "folder") {
        onChange({ ...value, customFolder: paths[0] });
      } else {
        onChange({
          ...value,
          customArchivos: [...new Set([...value.customArchivos, ...paths])],
        });
      }
    },
    (reason) => {
      if (reason === "timeout") toast.error("El selector de Windows no respondió. Revisa que el protocolo hermesagent esté instalado, o escribe la ruta a mano.");
    },
  );

  // Acento del agente: fucsia ZCode, naranja Claude.
  const accent =
    executor === "claude"
      ? {
          text: "text-orange-500 dark:text-orange-400",
          border: "border-orange-500/60",
          bg: "bg-orange-500/10",
        }
      : {
          text: "text-fuchsia-500 dark:text-fuchsia-400",
          border: "border-fuchsia-500/60",
          bg: "bg-fuchsia-500/10",
        };

  const typeMeta = value.taskType ? TASK_TYPE_META[value.taskType] : null;
  // Separación explícita por MUNDO (CONTRATO_AGENTE.md §4): el selector muestra
  // ambos grupos separados; las carpetas del mundo incompatible con el tipo
  // elegido aparecen deshabilitadas (así la regla se ve, no se adivina).
  const enabled = workspaces.filter((w) => w.enabled);
  // Orden alfabético dentro de cada grupo: si no, el selector mezclaba las
  // carpetas en el orden que las sembró la base (pedido explícito de Cris).
  const byLabel = (a: { label: string }, b: { label: string }) =>
    a.label.localeCompare(b.label, "es", { sensitivity: "base" });
  const devGroup = enabled.filter((w) => w.vcs === "git").sort(byLabel);
  const repGroup = enabled.filter((w) => w.vcs === "ninguno").sort(byLabel);
  const isAllowed = (w: { vcs: string }) =>
    !typeMeta?.vcs || w.vcs === typeMeta.vcs;
  const chosen = workspaces.find((w) => w._id === value.workspaceId);
  // Carpeta: una sola decisión con dos formas (registrada | propia) que
  // comparten el MISMO lugar; el material de contexto va justo debajo.
  const setFolderMode = (custom: boolean) => {
    if (custom === value.customMode) return;
    onChange(
      custom
        ? // Carpeta propia: sin carpeta registrada y estrategia fija
          // solo-local (sin git).
          { ...value, customMode: true, workspaceId: "", gitStrategy: "solo-local" }
        : // Volver a la registrada: soltar lo custom y restablecer la
          // estrategia por defecto.
          { ...value, customMode: false, customFolder: "", customArchivos: [], gitStrategy: "rama-pr" },
    );
  };
  const isCorreo = value.taskType === "correo";
  const pathInvalid =
    !!value.customFolder && !/^([a-zA-Z]:\\|\\\\)/.test(value.customFolder.trim());

  return (
    <div className="divide-y divide-line border-t border-line">
      {/* Cuenta: con qué login de Claude Code corre (se verifica antes de lanzar). */}
      {executor === "claude" && (
        <Dim label="Cuenta">
          <ClaudeAccountPicker
            value={value.claudeAccount}
            onChange={(claudeAccount) => onChange({ ...value, claudeAccount })}
            bridgeActive={!!bridge?.active}
            accent={accent}
          />
        </Dim>
      )}

      {/* Modelo: pegado al agente elegido arriba (el catálogo depende de él). */}
      <Dim label="Modelo">
        <AgentModelSelect
          executor={executor}
          value={value.model}
          onChange={(model) => onChange({ ...value, model })}
        />
      </Dim>

      {/* Trabajo: el tipo decide el mundo (Git vs archivos) y las reglas. */}
      <Dim label="Trabajo">
        <div
          role="radiogroup"
          aria-label="Tipo de trabajo"
          className="grid grid-cols-3 gap-1 sm:grid-cols-6"
        >
          {TASK_TYPES.map((t) => {
            const meta = TASK_TYPE_META[t];
            const active = value.taskType === t;
            // El tipo Correo solo aplica a tareas de origen correo (traen el
            // correo completo para el prompt de la respuesta).
            const bloqueado = t === "correo" && !correoOrigen;
            return (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={bloqueado}
                title={bloqueado ? "Solo para tareas que nacieron de un correo marcado" : meta.hint}
                onClick={() => {
                  // Si la carpeta elegida no sirve para el nuevo tipo, soltarla.
                  const newMeta = TASK_TYPE_META[t];
                  const stillValid = workspaces.some(
                    (w) =>
                      w._id === value.workspaceId &&
                      w.enabled &&
                      (!newMeta.vcs || w.vcs === newMeta.vcs),
                  );
                  onChange({ ...value, taskType: t, workspaceId: stillValid ? value.workspaceId : "" });
                }}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-el border-el px-1 py-2 text-xs font-medium transition-colors",
                  active ? cn(accent.border, accent.bg, "text-ink") : "border-line text-mute hover:bg-panel2",
                  bloqueado && "cursor-not-allowed opacity-40 hover:bg-transparent",
                )}
              >
                <meta.Icon className={cn("h-4 w-4", active && accent.text)} />
                {meta.label}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-mute">
          {typeMeta ? (
            <>
              {typeMeta.hint}
              {typeMeta.vcs === "ninguno" && " · prohibido git: ni .md ni .pbix se versionan"}
              {typeMeta.vcs === "git" && " · rama agent/*, nunca master"}
            </>
          ) : (
            "Elige qué tipo de trabajo es."
          )}
        </p>
      </Dim>

      {/* Dónde: carpeta de trabajo (registrada o propia) + contexto. */}
      <Dim label={isCorreo ? "Contexto" : "Carpeta"}>
        {!isCorreo && (
          <div className="flex flex-wrap items-stretch gap-2">
            <Segmented
              ariaLabel="Carpeta de trabajo"
              accentBg={accent.bg}
              value={value.customMode ? "propia" : "registrada"}
              onChange={(v) => setFolderMode(v === "propia")}
              options={[
                { value: "registrada", label: "Registrada", title: "Repos y reportes registrados" },
                { value: "propia", label: "Propia", title: "Carpeta local cualquiera, sin git" },
              ]}
            />

            {!value.customMode ? (
              <div className="min-w-[12rem] flex-1">
                <select
                  value={value.workspaceId}
                  onChange={(e) => onChange({ ...value, workspaceId: e.target.value })}
                  className="input"
                  aria-label={`Carpeta registrada${typeMeta?.vcs ? " (obligatoria)" : ""}`}
                >
                  <option value="">
                    {typeMeta?.vcs === "git"
                      ? "Elige el repo Git…"
                      : typeMeta?.vcs === "ninguno"
                        ? "Elige la carpeta del reporte…"
                        : "Elige la carpeta donde trabaja…"}
                  </option>
                  {repGroup.length > 0 && (
                    <optgroup label="📊 Reportes — carpetas locales (sin git)">
                      {repGroup.map((w) => (
                        <option key={w._id} value={w._id} disabled={!isAllowed(w)}>
                          {w.label} · {AREA_META[w.area as Area]?.label ?? w.area}
                          {!isAllowed(w) ? " (no aplica a este tipo)" : ""}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {devGroup.length > 0 && (
                    <optgroup label="🔀 Desarrollo — repos Git">
                      {devGroup.map((w) => (
                        <option key={w._id} value={w._id} disabled={!isAllowed(w)}>
                          {w.label} · {AREA_META[w.area as Area]?.label ?? w.area}
                          {!isAllowed(w) ? " (no aplica a este tipo)" : ""}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
            ) : (
              <div className="min-w-[12rem] flex-1">
                <div className="flex gap-1.5">
                  <input
                    value={value.customFolder}
                    onChange={(e) => onChange({ ...value, customFolder: e.target.value })}
                    placeholder="C:\proyectos\mi-carpeta"
                    spellCheck={false}
                    className="input min-w-0 flex-1 font-mono text-xs"
                    aria-label="Ruta de la carpeta propia"
                    aria-invalid={pathInvalid}
                  />
                  <button
                    type="button"
                    disabled={picker.esperando}
                    onClick={() => picker.abrir("folder")}
                    className="btn-secondary shrink-0 px-2.5 text-xs"
                    title="Abre el diálogo de Windows (puedes crear la carpeta ahí mismo)"
                  >
                    {picker.esperando ? "Eligiendo…" : "Elegir…"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
        {/* Una sola línea bajo la carpeta: ruta elegida, error o ayuda. */}
        {!isCorreo && !value.customMode && chosen && (
          <p className="mt-1.5 truncate font-mono text-[11px] text-faint" title={chosen.path}>
            {workspaceLabel(chosen)}
          </p>
        )}
        {!isCorreo && value.customMode && (
          <p
            className={cn(
              "mt-1.5 text-[11px] leading-snug",
              pathInvalid ? "text-amber-600 dark:text-amber-400" : "text-mute",
            )}
          >
            {pathInvalid
              ? "Debe ser una ruta absoluta de este PC (C:\\… o \\\\servidor\\…)."
              : picker.esperando
                ? "Se abrió el diálogo de Windows: elige o crea la carpeta."
                : "Si no existe, se crea al despachar. Sin git: nada se versiona ni sube."}
          </p>
        )}

        {/* Material de contexto: justo debajo de la carpeta. */}
        <div className={cn(!isCorreo && "mt-3")}>
          {value.customMode && !isCorreo ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-ink">Archivos para el agente</p>
                <button
                  type="button"
                  disabled={picker.esperando}
                  onClick={() => picker.abrir("files")}
                  className="rounded-el border-el border-line px-2 py-1 text-xs font-medium text-ink hover:bg-panel2 disabled:opacity-50"
                >
                  + Agregar archivos…
                </button>
              </div>
              {value.customArchivos.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {value.customArchivos.map((a) => (
                    <span
                      key={a}
                      title={a}
                      className="inline-flex max-w-full items-center gap-1 rounded-el border-el border-line bg-panel2 px-1.5 py-0.5 font-mono text-[11px] text-ink"
                    >
                      <span className="truncate">{a.split(/[\\/]/).pop()}</span>
                      <button
                        type="button"
                        aria-label={`Quitar ${a.split(/[\\/]/).pop()}`}
                        onClick={() =>
                          onChange({
                            ...value,
                            customArchivos: value.customArchivos.filter((x) => x !== a),
                          })
                        }
                        className="shrink-0 text-faint hover:text-ink"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
              <p className="mt-1 text-[11px] leading-snug text-mute">
                Se copian dentro de la carpeta al despachar; los originales quedan donde están.
              </p>
            </>
          ) : isCorreo ? (
            contextSlot
          ) : (
            <ContextoAdicional count={contextCount}>{contextSlot}</ContextoAdicional>
          )}
        </div>
      </Dim>

      {/* Modo: autonomía, plan antes de ejecutar y (si aplica) git. Solo la
          descripción de lo elegido, en una línea. */}
      <Dim label="Modo">
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            ariaLabel="Autonomía"
            accentBg={accent.bg}
            value={value.autonomy}
            onChange={(a) => onChange({ ...value, autonomy: a as Autonomy })}
            options={AUTONOMIES.map((a) => ({
              value: a,
              label: AUTONOMY_META[a].label,
              title: AUTONOMY_META[a].desc,
              Icon: AUTONOMY_META[a].Icon,
            }))}
          />
          <Segmented
            ariaLabel="Modo de ejecución"
            accentBg={accent.bg}
            value={value.planMode ? "plan" : "directo"}
            onChange={(v) => onChange({ ...value, planMode: v === "plan" })}
            options={[
              { value: "directo", label: "Directo", title: "Planifica y ejecuta de una", Icon: Rocket },
              { value: "plan", label: "Plan primero", title: "Planifica en solo lectura y espera tu OK", Icon: Compass },
            ]}
          />
        </div>
        {/* Estrategia de Git: desarrollo y ops, con carpeta registrada (la
            propia queda fija en solo-local). */}
        {(value.taskType === "desarrollo" || value.taskType === "ops") && !value.customMode && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-xs text-mute">Git</span>
            <Segmented
              ariaLabel="Estrategia de Git"
              accentBg={value.gitStrategy === "main-directo" ? "bg-red-500/15" : accent.bg}
              value={value.gitStrategy}
              onChange={(g) => onChange({ ...value, gitStrategy: g as GitStrategy })}
              options={GIT_STRATEGIES.map((g) => ({
                value: g,
                label: g === "rama-pr" ? "Rama + PR" : "Directo a main",
                title: GIT_STRATEGY_META[g].desc,
                Icon: GIT_STRATEGY_META[g].Icon,
              }))}
            />
          </div>
        )}
        <p className="mt-1.5 text-[11px] leading-snug text-mute">
          {AUTONOMY_META[value.autonomy].desc}
          {value.planMode && " Primero planifica y espera tu OK."}
        </p>
        {value.gitStrategy === "main-directo" &&
          (value.taskType === "desarrollo" || value.taskType === "ops") &&
          !value.customMode && (
            <p className="mt-0.5 text-[11px] leading-snug text-red-600 dark:text-red-400">
              ⚠ Commits y push directo a master/main: se publica a producción al pushear.
            </p>
          )}
      </Dim>

      {/* Avisos por WhatsApp (vía Hermes). */}
      <Dim label="Avisos">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <Segmented
            ariaLabel="Avisos por WhatsApp"
            accentBg="bg-emerald-500/15"
            value={value.notifyWhatsapp}
            onChange={(n) => onChange({ ...value, notifyWhatsapp: n as NotifyMode })}
            options={NOTIFY_MODES.map((n) => ({
              value: n,
              label: NOTIFY_META[n].label,
              title: NOTIFY_META[n].desc,
            }))}
          />
          <span className="text-[11px] leading-snug text-mute">
            WhatsApp · {NOTIFY_META[value.notifyWhatsapp].desc.toLowerCase()}
          </span>
        </div>
      </Dim>
    </div>
  );
}

/**
 * Fila de dimensión: nombre corto a la izquierda (riel) y controles a la
 * derecha; en pantallas chicas se apila. Sin subtítulos: la ayuda vive en
 * una sola línea bajo los controles (la de la opción elegida).
 */
function Dim({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5 py-3 first:pt-0 sm:grid-cols-[5rem_minmax(0,1fr)] sm:gap-4">
      <p className="text-xs font-medium text-mute sm:pt-2">{label}</p>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/**
 * Control segmentado único del modal (autonomía, plan, git, avisos, carpeta,
 * esfuerzo): mismo alto, mismo tamaño de letra, la descripción en tooltip.
 */
export function Segmented<T extends string>({
  ariaLabel,
  value,
  onChange,
  options,
  accentBg,
  className,
}: {
  ariaLabel: string;
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string; title?: string; Icon?: typeof Rocket }>;
  accentBg: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn("inline-flex max-w-full flex-wrap rounded-el border-el border-line p-0.5", className)}
    >
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[calc(var(--radius)-2px)] px-2.5 py-1.5 text-xs font-medium transition-colors",
              active ? cn(accentBg, "text-ink") : "text-mute hover:text-ink",
            )}
          >
            {o.Icon && <o.Icon className="h-3.5 w-3.5 shrink-0" />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Estado del puente para el pie del modal: qué pasa al guardar. */
export function BridgeStatusLine() {
  const { token } = useAuth();
  const bridge = useQuery(api.agent.bridgeStatus, token ? { sessionToken: token } : "skip");
  if (!bridge) return null;
  return (
    <p className="flex min-w-0 items-center gap-1.5 text-[11px] text-mute">
      {bridge.active ? (
        <CircleDot className="h-3 w-3 shrink-0 text-emerald-500" />
      ) : (
        <Circle className="h-3 w-3 shrink-0 text-faint" />
      )}
      <span className="truncate">
        {!bridge.active
          ? "Puente apagado: queda en cola"
          : (bridge.activeRuns ?? []).length > 0
            ? `Puente con ${bridge.activeRuns.length} corrida${bridge.activeRuns.length > 1 ? "s" : ""}${(bridge.queueDepth ?? 0) > 0 ? ` · ${bridge.queueDepth} en cola` : ""}`
            : "Puente activo · sale al guardar"}
      </span>
    </p>
  );
}

/**
 * Resumen plegado de la delegación (edición de una tarea ya delegada): una
 * línea con todo lo decidido y "Editar" para desplegar el detalle.
 */
export function AgentConfigSummary({
  executor,
  value,
  onEdit,
}: {
  executor: DelegatedExecutor;
  value: AgentConfig;
  onEdit: () => void;
}) {
  const { token } = useAuth();
  const workspaces =
    useQuery(api.agent.listWorkspaces, token ? { sessionToken: token } : "skip") ?? [];
  const accounts = useQuery(
    api.agent.listClaudeAccounts,
    token && executor === "claude" ? { sessionToken: token } : "skip",
  );
  const meta = EXECUTOR_META[executor];
  const acctId = value.claudeAccount || accounts?.defaultAccount || "";
  const acct = accounts?.accounts.find((a) => a.id === acctId);
  const folder = value.customMode
    ? value.customFolder.split(/[\\/]/).filter(Boolean).pop()
    : workspaces.find((w) => w._id === value.workspaceId)?.label;
  const parts = [
    executor === "claude" && acct ? acct.label : "",
    value.model ? agentModelLabel(value.model) : "modelo default",
    value.taskType ? TASK_TYPE_META[value.taskType].label : "",
    folder ?? "",
    AUTONOMY_META[value.autonomy].label,
    value.planMode ? "Plan primero" : "",
    value.notifyWhatsapp !== "off" ? `WhatsApp: ${NOTIFY_META[value.notifyWhatsapp].label.toLowerCase()}` : "",
  ].filter(Boolean);
  return (
    <button
      type="button"
      onClick={onEdit}
      aria-expanded={false}
      className="flex w-full items-start gap-2.5 rounded-el border-el border-line px-3 py-2.5 text-left transition-colors hover:bg-panel2"
    >
      <meta.Icon className={cn("mt-0.5 h-4 w-4 shrink-0", meta.color)} />
      <span className="min-w-0 flex-1 text-sm text-ink">
        <span className="font-medium">{meta.label}</span>
        <span className="text-mute"> · {parts.join(" · ")}</span>
      </span>
      <span className="shrink-0 pt-0.5 text-xs font-medium text-accent">Editar</span>
    </button>
  );
}

/**
 * Modelo del agente: vive junto al selector de ejecutor (el catálogo depende
 * del agente elegido). Sin modelo = el default de su config.
 */
export function AgentModelSelect({
  executor,
  value,
  onChange,
}: {
  executor: DelegatedExecutor;
  value: string;
  onChange: (model: string) => void;
}) {
  const { token } = useAuth();
  const models = useQuery(
    api.agent.listModels,
    token ? { sessionToken: token, agent: executor } : "skip",
  );
  const modelList = models?.models ?? [];
  const defaultModel = models?.default ?? "";
  // Claude: el esfuerzo es un control aparte que viaja como sufijo del id
  // (claude/opus-5.5-medium). Ids viejos con esfuerzo (…-high) se separan.
  const isClaude = executor === "claude";
  const { base, effort } = isClaude ? splitClaudeModel(value) : { base: value, effort: "" };
  // Un id guardado que ya no está en el catálogo se sigue mostrando.
  const options =
    base && !modelList.some((m) => m.id === base)
      ? [...modelList, { id: base, label: base.replace(/^claude\//, "") }]
      : modelList;
  const canEffort = isClaude && /^claude\/(sonnet|opus|haiku)/i.test(base);
  const select = (
    <select
      value={base}
      onChange={(e) => {
        const next = e.target.value;
        onChange(isClaude ? composeClaudeModel(next, effort || "high") : next);
      }}
      className="input"
      aria-label={`Modelo de ${EXECUTOR_META[executor].label}`}
    >
      <option value="">
        {defaultModel ? `Default (${defaultModel.split("/").pop()})` : "Default de su config"}
      </option>
      {options.map((m) => (
        <option key={m.id} value={m.id}>
          {m.label}
        </option>
      ))}
    </select>
  );
  if (!isClaude) return select;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="min-w-[10rem] flex-1">{select}</div>
      {canEffort && (
        <div
          role="radiogroup"
          aria-label="Esfuerzo"
          title="Esfuerzo de razonamiento del modelo"
          className="inline-flex items-center rounded-el border-el border-line p-0.5"
        >
          <span className="px-1.5 text-[11px] text-faint">Esfuerzo</span>
          {CLAUDE_EFFORTS.map((e) => {
            // Id sin sufijo (viejo/custom): ninguno activo — no viaja --effort.
            const active = effort === e;
            return (
              <button
                key={e}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange(composeClaudeModel(base, e))}
                className={cn(
                  "rounded-[calc(var(--radius)-2px)] px-2.5 py-1.5 text-xs font-medium transition-colors",
                  active ? "bg-orange-500/10 text-ink" : "text-mute hover:text-ink",
                )}
              >
                {CLAUDE_EFFORT_LABEL[e]}
              </button>
            );
          })}
        </div>
      )}
      {effort && !(CLAUDE_EFFORTS as readonly string[]).includes(effort) && (
        <span className="text-[11px] text-faint">esfuerzo {CLAUDE_EFFORT_LABEL[effort] ?? effort}</span>
      )}
    </div>
  );
}

/**
 * Cuenta de Claude Code de la tarea: estado REAL del login de cada cuenta
 * (el puente corre `claude auth status` y lo publica), la default global y
 * los atajos para verificar ahora o iniciar sesión (el puente abre una
 * consola con `claude auth login` en el PC; la otra cuenta no se toca).
 */
function ClaudeAccountPicker({
  value,
  onChange,
  bridgeActive,
  accent,
}: {
  value: string;
  onChange: (id: string) => void;
  bridgeActive: boolean;
  accent: { text: string; border: string; bg: string };
}) {
  const { token } = useAuth();
  const data = useQuery(api.agent.listClaudeAccounts, token ? { sessionToken: token } : "skip");
  const setDefault = useMutation(api.agent.setDefaultClaudeAccount);
  const request = useMutation(api.agent.requestClaudeAccountAction);
  const [busy, setBusy] = useState<"" | "refresh" | "login">("");

  const accounts = data?.accounts ?? [];
  const defaultId = data?.defaultAccount ?? "";
  const effective = value || defaultId;
  const current = accounts.find((a) => a.id === effective);
  const lastCheck = accounts.reduce((mx, a) => Math.max(mx, a.checkedAt ?? 0), 0);
  const stale = !lastCheck || Date.now() - lastCheck > 10 * 60 * 1000;
  // Solicitud en curso: el puente la consume y la limpia (pending = null).
  const pending = !!data?.pending?.action;

  const ask = async (action: "refresh" | "login", accountId: string) => {
    if (!token) return;
    setBusy(action);
    try {
      await request({ sessionToken: token, action, accountId });
      if (action === "login")
        toast.success("Se abre una consola en tu PC para iniciar sesión (revisa el navegador).");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo enviar la solicitud");
    } finally {
      setTimeout(() => setBusy(""), 1500);
    }
  };

  return (
    <div className="space-y-2">
      <div role="radiogroup" aria-label="Cuenta de Claude Code" className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {accounts.map((a) => {
          const active = effective === a.id;
          const known = a.loggedIn !== undefined;
          return (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(a.id)}
              className={cn(
                "flex flex-col gap-0.5 rounded-el border-el p-2 text-left transition-colors",
                active ? cn(accent.border, accent.bg) : "border-line hover:bg-panel2",
              )}
            >
              <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <span
                  aria-hidden
                  className={cn(
                    "h-2 w-2 shrink-0 rounded-full",
                    !known ? "bg-line" : a.loggedIn ? "bg-emerald-500" : "bg-red-500",
                  )}
                />
                {a.label}
                {a.id === defaultId && (
                  <span className="rounded-full border border-line px-1.5 text-[11px] font-medium text-faint">
                    default
                  </span>
                )}
              </span>
              <span className="truncate text-[11px] leading-snug text-mute">
                {!known
                  ? "sin verificar"
                  : a.loggedIn
                    ? [a.email, a.orgName && `${a.orgName}${a.subscriptionType ? ` (${a.subscriptionType})` : ""}`]
                        .filter(Boolean)
                        .join(" · ") || "sesión iniciada"
                    : "sin sesión iniciada"}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-mute">
        <span>
          {value ? "Cuenta fija para esta tarea." : `Usa la default (${current?.label ?? "—"}).`}
          {lastCheck ? ` Verificado ${formatAgo(lastCheck)}.` : ""}
        </span>
        {value && (
          <button type="button" className="underline hover:text-ink" onClick={() => onChange("")}>
            Usar la default
          </button>
        )}
        {effective && effective !== defaultId && token && (
          <button
            type="button"
            className="underline hover:text-ink"
            onClick={() =>
              void setDefault({ sessionToken: token, accountId: effective }).then(() =>
                toast.success(`${current?.label ?? effective} es ahora la cuenta default`),
              )
            }
          >
            Hacer default
          </button>
        )}
        <button
          type="button"
          disabled={!bridgeActive || busy !== "" || pending}
          onClick={() => void ask("refresh", effective)}
          className="inline-flex items-center gap-1 underline hover:text-ink disabled:no-underline disabled:opacity-50"
          title={bridgeActive ? "Correr claude auth status en el PC ahora" : "El puente está apagado"}
        >
          <RefreshCw className={cn("h-3 w-3", (busy === "refresh" || pending) && "animate-spin")} />
          Verificar
        </button>
      </div>

      {current && current.loggedIn === false && (
        <div className="flex flex-wrap items-center gap-2 rounded-el border-el border-red-500/40 bg-red-500/5 p-2 text-xs text-ink">
          <span className="flex-1">
            La cuenta {current.label} no tiene sesión iniciada: la tarea no se lanzará hasta que inicies sesión.
          </span>
          <button
            type="button"
            disabled={!bridgeActive || busy !== ""}
            onClick={() => void ask("login", current.id)}
            className="btn-primary inline-flex items-center gap-1.5 text-xs disabled:opacity-50"
          >
            {busy === "login" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogIn className="h-3.5 w-3.5" />}
            Iniciar sesión
          </button>
        </div>
      )}

      {(!bridgeActive || stale) && (
        <p className="text-[11px] leading-snug text-amber-600 dark:text-amber-400">
          {!bridgeActive
            ? "Puente apagado: no se puede confirmar la sesión. Se verifica de nuevo al lanzar."
            : "Estado sin verificar hace rato: pulsa Verificar. Igual se verifica al lanzar."}
        </p>
      )}
    </div>
  );
}
