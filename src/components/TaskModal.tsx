import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useMutation, useQuery } from "convex/react";
import { motion, AnimatePresence } from "framer-motion";
import { arrayMove } from "@dnd-kit/sortable";
import {
  X,
  Trash2,
  Loader2,
  Check,
  ExternalLink,
  AlertTriangle,
  Unlink,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Zap,
  type LucideIcon,
} from "lucide-react";
import toast from "react-hot-toast";
import { startOfDay } from "date-fns";
import type { Doc } from "~/convex/_generated/dataModel";
import { api } from "~/convex/_generated/api";
import { CatchupNoteField } from "./CatchupPinButton";
import {
  AREAS,
  STATUSES,
  AREA_META,
  STATUS_META,
  EXECUTORS,
  EXECUTOR_META,
  type Area,
  type Status,
  type Executor,
  isDelegatedExecutor,
} from "../lib/constants";
import { cn } from "../lib/utils";
import { SUPER_URGENT_ENABLED, AGENT_UI_ENABLED } from "../lib/utils";
import { ChecklistField } from "./ChecklistField";
import type { ChecklistItem } from "./SubtaskItem";
import { DatePicker } from "./DatePicker";
import { ClickUpDestinationPicker } from "./ClickUpDestinationPicker";
import {
  AgentConfigSummary,
  AgentDelegationSection,
  BridgeStatusLine,
  EMPTY_AGENT_CONFIG,
  agentConfigFromTask,
  type AgentConfig,
} from "./AgentDelegationSection";
import { AgentRunsPanel } from "./AgentRunsPanel";
import { TASK_TYPE_META, AGENT_STATE_META, type AgentState } from "../lib/constants";
import {
  ContextPicker,
  EMPTY_CONTEXT,
  type ContextPaths,
} from "./ContextPicker";
import { useAuth } from "../hooks/useAuth";
import { isMobileLike } from "../hooks/usePwaInstall";

/**
 * Bloque del modal. Escala tipográfica única del modal (4 pasos):
 *  16px título · 14px inputs/cuerpo · 12px etiquetas y controles · 11px ayuda.
 * El encabezado de bloque es el ÚNICO texto en versalitas; los campos usan
 * FieldLabel (12px, sin mayúsculas).
 */
function ModalSection({
  title,
  aside,
  className,
  children,
}: {
  title: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("space-y-3", className)}>
      <div className="flex min-h-6 items-center justify-between gap-2 border-b border-line pb-1.5">
        <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-mute">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function FieldLabel({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-xs font-medium text-mute">
      {children}
    </label>
  );
}

/**
 * Menú ⋯ del encabezado: acciones poco frecuentes o destructivas (imprevisto,
 * desvincular, eliminar) fuera del pie, que queda solo con Cancelar/Guardar.
 */
function MoreMenu({
  items,
  disabled,
}: {
  items: Array<{
    label: string;
    Icon: LucideIcon;
    onSelect: () => void;
    title?: string;
    danger?: boolean;
    separated?: boolean;
  }>;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    // Captura: Escape cierra el menú sin cerrar el modal.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Más acciones"
        title="Más acciones"
        className="rounded-el p-1.5 text-faint transition-colors hover:bg-panel2 hover:text-ink disabled:opacity-50"
      >
        <MoreHorizontal className="h-5 w-5" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-20 mt-1 w-60 overflow-hidden rounded-el border-el border-line bg-panel py-1 shadow-el-lg"
        >
          {items.map((it) => (
            <div key={it.label}>
              {it.separated && <div role="separator" className="my-1 border-t border-line" />}
              <button
                type="button"
                role="menuitem"
                title={it.title}
                onClick={() => {
                  setOpen(false);
                  it.onSelect();
                }}
                className={cn(
                  "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors hover:bg-panel2",
                  it.danger ? "text-danger" : "text-ink",
                )}
              >
                <it.Icon className="h-4 w-4 shrink-0" />
                {it.label}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface TaskModalProps {
  task?: Doc<"tasks"> | null; // si viene, es edición; si no, crear
  open: boolean;
  onClose: () => void;
  /** Estado/área por defecto al crear (opcional). */
  defaultStatus?: Status;
  defaultArea?: Area;
  /** Áreas ocultas (no se muestran en el selector al crear). */
  hiddenAreas?: string[];
}

export function TaskModal({
  task,
  open,
  onClose,
  defaultStatus = "pendiente",
  defaultArea = "patagonia",
  hiddenAreas = [],
}: TaskModalProps) {
  const isEdit = !!task;
  // Áreas visibles en el selector: las ocultas no aparecen al crear. Al editar
  // una tarea de un área oculta, la seguimos mostrando para no perder el dato.
  const visibleAreas = AREAS.filter(
    (a) => isEdit || !hiddenAreas.includes(a),
  );
  const { token } = useAuth();
  const createTask = useMutation(api.tasks.create);
  const updateTask = useMutation(api.tasks.update);
  const removeTask = useMutation(api.tasks.remove);
  const detachFromClickup = useMutation(api.tasks.detachFromClickup);
  const convertToImprevisto = useMutation(api.imprevistos.createFromTask);

  // Sub-tareas
  const subtasks = useQuery(
    api.subtasks.listByTask,
    task ? { taskId: task._id, sessionToken: token! } : "skip",
  );
  const createSub = useMutation(api.subtasks.create);
  const toggleSub = useMutation(api.subtasks.toggle);
  const removeSub = useMutation(api.subtasks.remove);
  const reorderSub = useMutation(api.subtasks.reorder);

  // Estado del form
  const [title, setTitle] = useState("");
  // Si el área por defecto está oculta, caer a la primera visible.
  const [area, setArea] = useState<Area>(
    hiddenAreas.includes(defaultArea)
      ? (visibleAreas[0] ?? defaultArea)
      : defaultArea,
  );
  const [status, setStatus] = useState<Status>(defaultStatus);
  const [executor, setExecutor] = useState<Executor>("cris");
  const [notes, setNotes] = useState("");
  // Cuadro de notas expandido: preferencia persistente entre sesiones.
  const [notesExpanded, setNotesExpanded] = useState<boolean>(() => {
    try {
      return localStorage.getItem("hermes-notes-expanded") === "1";
    } catch {
      return false;
    }
  });
  const [estimate, setEstimate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [progress, setProgress] = useState<number | "">("");
  const [standbyFrom, setStandbyFrom] = useState("");
  const [standbyUntil, setStandbyUntil] = useState("");
  const [scheduledDates, setScheduledDates] = useState("");
  const [requestedBy, setRequestedBy] = useState("");
  const [superUrgent, setSuperUrgent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newSub, setNewSub] = useState("");
  // Checklist de una tarea NUEVA: vive aquí hasta que exista a quién colgarlo.
  const [draftSubs, setDraftSubs] = useState<ChecklistItem[]>([]);
  const draftSeq = useRef(0);
  const [clickupParentId, setClickupParentId] = useState<string | undefined>(
    undefined,
  );
  const [clickupLocal, setClickupLocal] = useState<boolean>(false);
  const [clickupListId, setClickupListId] = useState<string | undefined>(
    undefined,
  );
  // Capa agente: config de delegación (solo usa con executor=zcode).
  const [agentCfg, setAgentCfg] = useState<AgentConfig>(EMPTY_AGENT_CONFIG);
  // Panel de corridas del agente (solo edición de una tarea delegada).
  const [runsOpen, setRunsOpen] = useState(false);
  // Delegación desplegada ("Editar" del resumen) para ESTA tarea (ctxKey).
  const [agentExpandedKey, setAgentExpandedKey] = useState<string | null>(null);
  // Respuesta de correo con el agente: indicación que viaja como followUp
  // del despacho (el contexto va en delegCtx → contextPaths).
  const [correoInstruccion, setCorreoInstruccion] = useState("");
  // Contexto de consulta de la delegación (picker nativo): viaja en
  // contextPaths para CUALQUIER tipo de tarea delegada.
  const [delegCtx, setDelegCtx] = useState<ContextPaths>(EMPTY_CONTEXT);

  // Cargar datos solo cuando CAMBIA el contexto (otra tarea, o editar↔nueva),
  // no cada vez que se reabre el modal. Así, si lo cierras por misclic mientras
  // escribías y lo vuelves a abrir, lo que tenías sigue ahí.
  // Clave de contexto: task id (o "new" si es creación) + defaults.
  const ctxKey = task ? task._id : `new:${defaultArea}:${defaultStatus}`;
  const lastCtx = useRef<string | null>(null);
  // Marca de hidratación: hasta que el estado local no refleja la tarea, NO
  // montamos el ClickUpDestinationPicker. El picker fija su modo (Mesa/Proyecto)
  // una sola vez al montar, así que montarlo antes de tiempo lo dejaría en
  // "Mesa Técnica" aunque la tarea tenga destino de proyecto.
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);
  /** Sube con "Vaciar": vuelve a cargar los valores iniciales. */
  const [resetCount, setResetCount] = useState(0);
  useEffect(() => {
    if (!open) return;
    // Si el contexto no cambió (reapertura del mismo modal tras un misclic),
    // conservar el borrador tal cual está — EXCEPTO la respuesta del correo:
    // ese campo parte siempre vacío para dar contexto nuevo en cada envío.
    if (lastCtx.current === ctxKey) {
      setHydratedKey(ctxKey);
      setCorreoInstruccion("");
      return;
    }
    lastCtx.current = ctxKey;
    if (task) {
      setTitle(task.title);
      setArea(task.area);
      setStatus(task.status);
      setExecutor(task.executor ?? "cris");
      setNotes(task.notes ?? "");
      setEstimate(task.estimate ?? "");
      setDueDate(task.dueDate ?? "");
      setProgress(task.progress ?? "");
      setStandbyFrom(task.standbyFrom ?? "");
      setStandbyUntil(task.standbyUntil ?? "");
      setScheduledDates(task.scheduledDates ?? "");
      setRequestedBy(task.requestedBy ?? "");
      setSuperUrgent(task.superUrgent ?? false);
      setClickupParentId(task.clickupParentId);
      setClickupListId(task.clickupListId);
      setClickupLocal(task.clickupLocal ?? false);
      setCorreoInstruccion("");
      const cfg = agentConfigFromTask({
        ...task,
        archivos: task.contextPaths?.archivos,
      });
      setAgentCfg(cfg);
      // En modo customizada los adjuntos viven en cfg.customArchivos (se
      // copian a la carpeta al despachar); delegCtx queda para el modo
      // registrado (referencias de solo lectura).
      setDelegCtx(
        cfg.customMode
          ? { carpetas: [], archivos: [] }
          : {
              carpetas: task.contextPaths?.carpetas ?? [],
              archivos: task.contextPaths?.archivos ?? [],
            },
      );
    } else {
      setTitle("");
      setArea(
        hiddenAreas.includes(defaultArea)
          ? (visibleAreas[0] ?? defaultArea)
          : defaultArea,
      );
      setStatus(defaultStatus);
      setExecutor("cris");
      setNotes("");
      setEstimate("");
      setDueDate("");
      setProgress("");
      setStandbyFrom("");
      setStandbyUntil("");
      setScheduledDates("");
      setRequestedBy("");
      setSuperUrgent(false);
      setClickupParentId(undefined);
      setClickupListId(undefined);
      setClickupLocal(false);
      setAgentCfg(EMPTY_AGENT_CONFIG);
      setDelegCtx(EMPTY_CONTEXT);
    }
    setNewSub("");
    setDraftSubs([]);
    setHydratedKey(ctxKey);
  }, [open, task, defaultArea, defaultStatus, ctxKey, resetCount]);

  async function handleSave() {
    if (saving) return;
    if (!title.trim()) {
      toast.error("El título es obligatorio");
      return;
    }
    // Capa agente: los tipos con mundo de trabajo definido exigen carpeta.
    // Aplica a TODO agente despachable (antes solo zcode: una tarea de Claude
    // se guardaba sin carpeta y el puente respondía con una pregunta).
    if (isDelegatedExecutor(executor) && AGENT_UI_ENABLED) {
      const t = agentCfg.taskType;
      if (agentCfg.customMode) {
        // Modo customizada: la carpeta elegida reemplaza al registro.
        if (!agentCfg.customFolder.trim()) {
          toast.error(
            "Elige (o crea) la carpeta customizada para la tarea delegada",
          );
          return;
        }
        if (!/^([a-zA-Z]:\\|\\\\)/.test(agentCfg.customFolder.trim())) {
          toast.error("La carpeta customizada debe ser una ruta absoluta de este PC (C:\\…)");
          return;
        }
      } else {
        const needsFolder = t ? TASK_TYPE_META[t]?.vcs : null;
        if (needsFolder && !agentCfg.workspaceId) {
          toast.error(
            `Elige la carpeta destino (${needsFolder === "git" ? "repo Git" : "reporte"}) para la tarea delegada`,
          );
          return;
        }
        // El puente no corre sin carpeta (salvo correo): pedirla aquí evita
        // la vuelta "el agente pregunta por la carpeta" después de despachar.
        if (!needsFolder && t !== "correo" && !agentCfg.workspaceId && !task?.workspacePath) {
          toast.error("Elige la carpeta de trabajo para la tarea delegada");
          return;
        }
      }
      // Respuesta de correo: la indicación de Cris es obligatoria (es lo que
      // guía al agente sobre qué responder).
      if (t === "correo" && !correoInstruccion.trim()) {
        toast.error("Escribe la indicación para la respuesta del correo");
        return;
      }
    }
    setSaving(true);
    // Un paso escrito sin Enter también cuenta.
    const pendingSub = newSub.trim() ? [newSub.trim()] : [];
    try {
      // ¿Cambió el destino ClickUp respecto al guardado? (parent o list)
      const destinationChanged =
        clickupParentId !== (task?.clickupParentId ?? undefined) ||
        clickupListId !== (task?.clickupListId ?? undefined);
      // Al EDITAR: mandamos los strings vacíos explícitamente (no undefined)
      // para que el backend sepa que hay que VACIAR esos campos (ej. limpiar
      // una fecha). Al CREAR: undefined para no setear campos vacíos.
      const blank = isEdit ? "" : undefined;
      const payload = {
        title: title.trim(),
        area,
        status,
        executor,
        notes: notes.trim() || blank,
        estimate: estimate.trim() || blank,
        dueDate: dueDate.trim() || blank,
        // Sin cambios no se manda: marcar el checklist puede haberla movido en
        // el servidor mientras el modal seguía con el valor de la apertura.
        progress:
          progress === "" || progress === task?.progress
            ? undefined
            : Number(progress),
        standbyFrom: standbyFrom.trim() || blank,
        standbyUntil: standbyUntil.trim() || blank,
        scheduledDates: scheduledDates.trim() || blank,
        requestedBy: requestedBy.trim() || blank,
        // Súper urgente: se manda siempre (true/false) para que al editar
        // quede explicito desmarcarla (update persiste el false).
        superUrgent,
        // Destino ClickUp: solo aplica a Patagonia.
        // Al EDITAR mandamos los dos campos SOLO si el destino cambió, y usamos
        // "" (no undefined) para decir "sin destino": Convex descarta los
        // undefined al serializar, así que un undefined explícito nunca llegaba
        // al backend y el destino viejo quedaba pegado. Si no cambió, no
        // mandamos nada, para no pisar un destino válido cuando el picker no
        // llegó a resolverlo al abrir.
        ...(area === "patagonia"
          ? {
              clickupLocal,
              ...(isEdit
                ? destinationChanged
                  ? {
                      clickupParentId: clickupParentId ?? "",
                      clickupListId: clickupListId ?? "",
                    }
                  : {}
                : {
                    // Al CREAR: omitir vacíos para no persistir strings vacíos.
                    ...(clickupParentId ? { clickupParentId } : {}),
                    ...(clickupListId ? { clickupListId } : {}),
                  }),
            }
          : isEdit && task
            ? // Si salió de Patagonia, limpiar el destino ClickUp.
              { clickupParentId: "", clickupListId: "" }
            : {}),
        // Capa agente: solo cuando el ejecutor es despachable por el puente
        // (la validación tipo↔vcs la repite el backend).
        ...(isDelegatedExecutor(executor)
          ? {
              taskType: agentCfg.taskType || undefined,
              // Modo customizada: sin workspace registrado, con ruta suelta;
              // al volver de custom a registrado se limpia la ruta vieja
              // ("" la vacía en el backend, que la normaliza a undefined).
              workspaceId: (agentCfg.customMode
                ? undefined
                : agentCfg.workspaceId || undefined) as Doc<"tasks">["workspaceId"],
              workspacePath: agentCfg.customMode
                ? agentCfg.customFolder
                : isEdit && task && !task.workspaceId && task.workspacePath
                  ? ""
                  : undefined,
              autonomy: agentCfg.autonomy,
              model: agentCfg.model || undefined,
              // Cuenta de Claude Code: "" en edición = volver a la default global.
              claudeAccount:
                executor === "claude"
                  ? agentCfg.claudeAccount || (isEdit ? "" : undefined)
                  : undefined,
              // Estrategia Git: solo-local la fija el modo customizada;
              // rama-pr/main-directo viajan con desarrollo y ops.
              gitStrategy: agentCfg.customMode
                ? "solo-local"
                : agentCfg.taskType === "desarrollo" || agentCfg.taskType === "ops"
                  ? agentCfg.gitStrategy
                  : undefined,
              notifyWhatsapp: agentCfg.notifyWhatsapp,
              // Modo plan: planifica primero (solo lectura) y espera tu OK.
              planMode: agentCfg.planMode,
              // Contexto: custom → archivos que se COPIAN a la carpeta al
              // despachar; registrado → referencias de solo lectura.
              contextPaths: agentCfg.customMode
                ? { carpetas: [], archivos: agentCfg.customArchivos }
                : delegCtx,
              // Respuesta de correo: la indicación viaja como followUp.
              ...(agentCfg.taskType === "correo"
                ? { correoInstruccion: correoInstruccion.trim() }
                : {}),
            }
          : {}),
      };
      if (isEdit && task) {
        await updateTask({ id: task._id, sessionToken: token!, ...payload });
        reportChecklist("Tarea actualizada", await saveChecklist(task._id, pendingSub));
      } else {
        const id = await createTask({ sessionToken: token!, ...payload });
        reportChecklist(
          "Tarea creada",
          await saveChecklist(id, [...draftSubs.map((s) => s.title), ...pendingSub]),
        );
      }
      // La indicación de la respuesta del correo ya viajó en el guardado:
      // no dejarla pegada para el próximo contexto (siempre parte nueva).
      setCorreoInstruccion("");
      // Invalidar el borrador: la próxima apertura empieza limpio (y el picker
      // se re-monta recién cuando el estado esté hidratado de nuevo).
      lastCtx.current = null;
      setHydratedKey(null);
      onClose();
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      toast.error(err instanceof Error ? err.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  }

  /**
   * Corta la conexión con ClickUp: la tarea se queda en el tablero pero deja
   * de sincronizarse, y a partir de aquí eliminarla NO la borra en ClickUp.
   * No manda nada a ClickUp: allá queda intacta.
   */
  async function handleDetach() {
    if (!task?.clickupId) return;
    if (
      !confirm(
        `¿Desvincular "${task.title}" de ClickUp?\n\n` +
          `• La tarea sigue en el Kanban, pero deja de sincronizarse.\n` +
          `• En ClickUp NO se toca nada: queda tal cual está.\n` +
          `• A partir de ahora, eliminarla aquí NO la borra en ClickUp.\n\n` +
          `Para volver a vincularla habría que importarla de nuevo.`,
      )
    )
      return;
    setSaving(true);
    try {
      await detachFromClickup({ id: task._id, sessionToken: token! });
      toast.success("Desvinculada de ClickUp");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "No se pudo desvincular",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!task) return;
    if (!confirm(`¿Eliminar "${task.title}"?`))
      return;
    setSaving(true);
    try {
      await removeTask({ id: task._id, sessionToken: token! });
      toast.success("Tarea eliminada");
      // Invalidar el borrador: la tarea ya no existe.
      lastCtx.current = null;
      setHydratedKey(null);
      onClose();
    } catch (err) {
      toast.error("No se pudo eliminar");
    } finally {
      setSaving(false);
    }
  }

  /**
   * Convierte la tarea en imprevisto de hoy (el camino inverso de promover):
   * la tarea sale del tablero —y su contraparte de ClickUp se borra por el
   * flujo estándar de eliminación— y nace un imprevisto con el mismo título
   * en el panel Hoy, que se sincroniza como subtask de "Imprevistos Cris".
   */
  async function handleConvertToImprevisto() {
    if (!task) return;
    if (
      !confirm(
        `¿Convertir "${task.title}" en imprevisto de hoy?\n\n` +
          `• La tarea sale del tablero (y se borra de ClickUp si estaba sincronizada).\n` +
          `• Aparece como imprevisto en el panel Hoy, vinculado como subtask de "Imprevistos Cris".`,
      )
    )
      return;
    setSaving(true);
    try {
      await convertToImprevisto({
        sessionToken: token!,
        taskId: task._id,
        day: startOfDay(new Date()).getTime(),
      });
      toast.success("Convertida en imprevisto de hoy");
      // Invalidar el borrador: la tarea ya no existe como tal.
      lastCtx.current = null;
      setHydratedKey(null);
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "No se pudo convertir en imprevisto",
      );
    } finally {
      setSaving(false);
    }
  }

  /**
   * Guarda pasos del checklist y devuelve los que no se pudieron guardar. En
   * serie: el servidor numera cada uno según los que ya existen.
   */
  async function saveChecklist(
    taskId: Doc<"tasks">["_id"],
    titles: string[],
  ): Promise<string[]> {
    const failed: string[] = [];
    for (const title of titles) {
      try {
        await createSub({ taskId, title, sessionToken: token! });
      } catch (err) {
        if (import.meta.env.DEV) console.error("[subtask create]", err);
        failed.push(title);
      }
    }
    return failed;
  }

  function reportChecklist(success: string, failed: string[]) {
    if (failed.length === 0) toast.success(success);
    else
      toast.error(
        `${success}, pero no se guardaron estos pasos del checklist: ${failed.join(" · ")}`,
        { duration: 15_000 },
      );
  }

  async function handleAddSubs(titles: string[]) {
    if (!task) {
      setDraftSubs((prev) => [
        ...prev,
        ...titles.map((title) => ({
          _id: `borrador-${draftSeq.current++}` as ChecklistItem["_id"],
          title,
          done: false,
        })),
      ]);
      return;
    }
    const failed = await saveChecklist(task._id, titles);
    if (failed.length === 0) return;
    toast.error("No se pudo agregar al checklist");
    // Devolver el texto para reintentar, sin pisar lo que se haya escrito.
    if (failed.length === 1) setNewSub((now) => now || failed[0]);
  }

  function handleToggleSub(id: ChecklistItem["_id"]) {
    toggleSub({ id, sessionToken: token! }).catch(() =>
      toast.error("No se pudo marcar el paso"),
    );
  }

  function handleRemoveSub(id: ChecklistItem["_id"]) {
    if (!task) {
      setDraftSubs((prev) => prev.filter((s) => s._id !== id));
      return;
    }
    removeSub({ id, sessionToken: token! }).catch(() =>
      toast.error("No se pudo eliminar el paso"),
    );
  }

  function handleMoveSub(from: number, to: number) {
    if (!task) {
      setDraftSubs((prev) => arrayMove(prev, from, to));
      return;
    }
    const id = subtasks?.[from]?._id;
    if (!id) return;
    reorderSub({ id, newOrder: to, sessionToken: token! }).catch((err) => {
      if (import.meta.env.DEV) console.error("[subtask reorder]", err);
      toast.error("No se pudo reordenar");
    });
  }

  /** Descarta el borrador de la tarea nueva (cerrar el modal lo conserva). */
  function handleClearDraft() {
    lastCtx.current = null;
    setResetCount((n) => n + 1);
  }

  // Atajos del modal. Los menús y calendarios abiertos frenan Escape antes de
  // que llegue hasta aquí.
  const onKey = useRef<(e: KeyboardEvent) => void>(() => {});
  onKey.current = (e) => {
    if (runsOpen || e.defaultPrevented) return;
    if (e.key === "Escape") onClose();
    else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void handleSave();
    }
  };
  useEffect(() => {
    if (!open) return;
    const listener = (e: KeyboardEvent) => onKey.current(e);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, [open]);

  // Resumen plegado del agente: solo al EDITAR una tarea ya delegada al mismo
  // agente (en la mayoría de las ediciones no se toca la delegación). La
  // clave por tarea hace que se vuelva a plegar al abrir otra.
  const agentCollapsed =
    isEdit &&
    !!task?.agentState &&
    isDelegatedExecutor(executor) &&
    executor === task.executor &&
    agentExpandedKey !== ctxKey;
  const checklist: ChecklistItem[] = isEdit ? (subtasks ?? []) : draftSubs;
  const subDone = checklist.filter((s) => s.done).length;
  const hasDraft =
    !isEdit && !!(title.trim() || notes.trim() || newSub.trim() || draftSubs.length);
  const agentMeta =
    isEdit && task?.agentState && isDelegatedExecutor(executor) && AGENT_UI_ENABLED
      ? AGENT_STATE_META[task.agentState as AgentState]
      : undefined;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          // mousedown y no click: soltar fuera una selección de texto cerraba.
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 48, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 340, damping: 30 }}
            role="dialog"
            aria-modal="true"
            aria-label={isEdit ? "Editar tarea" : "Nueva tarea"}
            className="flex max-h-[94dvh] w-full max-w-2xl lg:max-w-[60rem] flex-col overflow-hidden rounded-t-2xl border-el border-line bg-panel shadow-el-lg sm:max-h-[92vh] sm:rounded-el-lg"
          >
            {/* Header: título + estado del agente (acceso a corridas) + ⋯ + cerrar. */}
            <div className="relative flex items-center gap-2 border-b border-line px-4 py-3 sm:px-5">
              <h2 className="min-w-0 flex-1 truncate font-display text-base font-semibold text-ink">
                {isEdit ? "Editar tarea" : "Nueva tarea"}
              </h2>
              {agentMeta && (
                <button
                  type="button"
                  onClick={() => setRunsOpen(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border-el px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:bg-panel2"
                  style={{
                    borderColor: `color-mix(in srgb, ${agentMeta.tone ?? "var(--border)"} 55%, transparent)`,
                  }}
                  title="Ver corridas y acciones del agente"
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: agentMeta.tone }} />
                  {agentMeta.label}
                  <span className="hidden text-mute sm:inline">· Corridas →</span>
                </button>
              )}
              {isEdit && task && (
                <MoreMenu
                  disabled={saving}
                  items={[
                    {
                      label: "Convertir en imprevisto",
                      Icon: Zap,
                      title: "La tarea sale del tablero (y de ClickUp) y pasa a ser un imprevisto de hoy en el panel Hoy.",
                      onSelect: handleConvertToImprevisto,
                    },
                    ...(task.clickupId && !task.clickupDetached
                      ? [
                          {
                            label: "Desvincular de ClickUp",
                            Icon: Unlink,
                            title: "Corta la conexión con ClickUp. La tarea sigue en el tablero; allá no se toca nada.",
                            onSelect: handleDetach,
                          },
                        ]
                      : []),
                    {
                      label: "Eliminar",
                      Icon: Trash2,
                      danger: true,
                      separated: true,
                      title:
                        task.clickupId && !task.clickupDetached
                          ? "Elimina la tarea aquí Y en ClickUp"
                          : "Elimina la tarea solo del tablero",
                      onSelect: handleDelete,
                    },
                  ]}
                />
              )}
              <button
                onClick={onClose}
                aria-label="Cerrar"
                className="shrink-0 rounded-el p-1.5 text-faint transition-colors hover:bg-panel2 hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body. En escritorio, dos columnas: a la izquierda lo que se
                escribe (qué, checklist, encargo al agente) y a la derecha lo
                que se elige (cuándo, quién, ClickUp). En pantallas chicas las
                columnas se disuelven (`contents`) y manda `order`. */}
            <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-4 py-5 sm:px-5 lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-0">
              <div className="contents lg:block lg:space-y-6 lg:pr-6">
              {/* ===== Qué: título, clasificación y notas (sin encabezado) ===== */}
              <div className="order-1 space-y-3">
                {/* En teléfono el teclado NO se abre solo: solo al tocar una
                    caja de texto. Desktop conserva el autofocus. */}
                <input
                  id="task-title"
                  autoFocus={!isMobileLike()}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="¿Qué hay que hacer?"
                  aria-label="Título"
                  aria-required
                  className="input text-base font-medium"
                />

                {/* Área · Estado · Súper urgente en una sola fila. */}
                <div className="flex flex-wrap items-stretch gap-2">
                  <div
                    role="radiogroup"
                    aria-label="Área"
                    className="flex min-w-[15rem] flex-[2] rounded-el border-el border-line p-0.5"
                  >
                    {visibleAreas.map((a) => {
                      const meta = AREA_META[a];
                      const active = area === a;
                      return (
                        <button
                          key={a}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setArea(a)}
                          style={
                            {
                              "--tone": meta.tone,
                              ...(active
                                ? { background: "color-mix(in srgb, var(--tone) 14%, transparent)" }
                                : {}),
                            } as CSSProperties
                          }
                          className={cn(
                            "flex flex-1 items-center justify-center gap-1.5 rounded-[calc(var(--radius)-2px)] px-2 py-1.5 text-xs font-medium transition-colors",
                            active ? "text-ink" : "text-mute hover:text-ink",
                          )}
                        >
                          <meta.Icon className="h-3.5 w-3.5" style={active ? { color: "var(--tone)" } : undefined} />
                          {meta.label}
                        </button>
                      );
                    })}
                  </div>
                  <select
                    id="task-status"
                    aria-label="Estado"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as Status)}
                    className="input min-w-[9rem] flex-1 py-1.5"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_META[s].label}
                      </option>
                    ))}
                  </select>
                  {/* Súper urgente: capa de visualización por encima de todo.
                      Solo versión web: en el APK el control no se muestra (y el
                      valor hidratado igual se reenvía al guardar). */}
                  {SUPER_URGENT_ENABLED && (
                    <button
                      type="button"
                      onClick={() => setSuperUrgent((v) => !v)}
                      aria-pressed={superUrgent}
                      aria-label="Súper urgente"
                      title="Súper urgente: ignora los filtros del tablero, siempre visible y primera, con borde holográfico"
                      style={
                        {
                          "--tone": "var(--status-urgente)",
                          ...(superUrgent
                            ? {
                                borderColor: "color-mix(in srgb, var(--status-urgente) 55%, transparent)",
                                color: "var(--tone)",
                              }
                            : {}),
                        } as CSSProperties
                      }
                      className={cn(
                        "relative grid w-10 shrink-0 place-items-center overflow-hidden rounded-el border-el transition-colors",
                        superUrgent ? "bg-panel2" : "border-line text-faint hover:bg-panel2 hover:text-ink",
                      )}
                    >
                      {superUrgent && <span aria-hidden className="su-ring z-[1]" />}
                      <Zap className={cn("relative z-[1] h-4 w-4", superUrgent && "fill-current")} />
                    </button>
                  )}
                </div>

                {/* Notas: para una tarea delegada son las INSTRUCCIONES del
                    agente. Expandible (preferencia persistida). */}
                <div className="relative">
                  <textarea
                    id="task-notes"
                    aria-label={isDelegatedExecutor(executor) ? "Instrucciones para el agente" : "Notas"}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={
                      isDelegatedExecutor(executor)
                        ? "Instrucciones para el agente: qué debe lograr, criterios de aceptación, contexto…"
                        : "Notas: detalles, criterios, contexto…"
                    }
                    rows={notesExpanded ? 16 : 3}
                    className="input resize-y pr-9 transition-[height] duration-150"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = !notesExpanded;
                      setNotesExpanded(next);
                      try {
                        localStorage.setItem("hermes-notes-expanded", next ? "1" : "0");
                      } catch {
                        // localStorage lleno/bloqueado: la preferencia es
                        // cosmética, no vale romper el modal por ella.
                      }
                    }}
                    aria-label={notesExpanded ? "Contraer notas" : "Expandir notas"}
                    title={notesExpanded ? "Contraer" : "Expandir"}
                    className="absolute right-1.5 top-1.5 rounded p-1 text-faint transition-colors hover:bg-panel2 hover:text-ink"
                  >
                    {notesExpanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              <ModalSection
                title="Checklist"
                className="order-2"
                aside={
                  checklist.length > 0 && (
                    <span className="text-[11px] tabular-nums text-mute">
                      {isEdit ? `${subDone}/${checklist.length}` : checklist.length}
                    </span>
                  )
                }
              >
                <ChecklistField
                  items={checklist}
                  draft={newSub}
                  onDraftChange={setNewSub}
                  onAdd={(titles) => void handleAddSubs(titles)}
                  onToggle={isEdit ? handleToggleSub : undefined}
                  onRemove={handleRemoveSub}
                  onMove={handleMoveSub}
                />
              </ModalSection>

              {/* ===== Cómo trabaja el agente (plegado al editar una tarea ya
                  delegada) ===== */}
              {isDelegatedExecutor(executor) && AGENT_UI_ENABLED && (
                <div className="order-5 space-y-3">
                  {agentCollapsed ? (
                    <AgentConfigSummary
                      executor={executor}
                      value={agentCfg}
                      onEdit={() => setAgentExpandedKey(ctxKey)}
                    />
                  ) : (
                    <AgentDelegationSection
                      value={agentCfg}
                      onChange={setAgentCfg}
                      area={area}
                      executor={executor}
                      correoOrigen={!!task?.correoId}
                      contextCount={delegCtx.carpetas.length + delegCtx.archivos.length}
                      contextSlot={
                        agentCfg.taskType === "correo" ? (
                          <div>
                            <textarea
                              id="task-correo"
                              aria-label="Respuesta del correo"
                              value={correoInstruccion}
                              onChange={(e) => setCorreoInstruccion(e.target.value)}
                              rows={2}
                              placeholder="Qué responderle, con qué datos o criterio…"
                              className="input mb-2 resize-y"
                            />
                            <ContextPicker value={delegCtx} onChange={setDelegCtx} />
                            <p className="mt-1.5 text-[11px] leading-snug text-mute">
                              Recibe el correo completo, tu indicación y este contexto. Devuelve una propuesta: nunca envía.
                            </p>
                          </div>
                        ) : (
                          <ContextPicker value={delegCtx} onChange={setDelegCtx} />
                        )
                      }
                    />
                  )}
                </div>
              )}
              </div>

              <div className="contents lg:block lg:space-y-6 lg:border-l lg:border-line lg:pl-6">
              {/* ===== Cuándo ===== */}
              <ModalSection title="Cuándo" className="order-3">
                <div
                  className="grid grid-cols-2 gap-3"
                >
                  <div className={cn(!isEdit && "col-span-2")}>
                    <FieldLabel>Entrega</FieldLabel>
                    <DatePicker
                      value={dueDate}
                      onChange={setDueDate}
                      placeholder="mañana, 29-jul…"
                      label="Calendario de fecha de entrega"
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="task-requested">Pedido por</FieldLabel>
                    <input
                      id="task-requested"
                      value={requestedBy}
                      onChange={(e) => setRequestedBy(e.target.value)}
                      placeholder="Persona"
                      className="input"
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="task-estimate">Estimación</FieldLabel>
                    <input
                      id="task-estimate"
                      value={estimate}
                      onChange={(e) => setEstimate(e.target.value)}
                      placeholder="~4 h"
                      className="input"
                    />
                  </div>
                  {isEdit && (
                    <div>
                      <FieldLabel htmlFor="task-progress">Progreso %</FieldLabel>
                      <input
                        id="task-progress"
                        type="number"
                        min={0}
                        max={100}
                        value={progress}
                        onChange={(e) => setProgress(e.target.value === "" ? "" : Number(e.target.value))}
                        placeholder="0"
                        className="input"
                      />
                    </div>
                  )}
                </div>

                {/* Fechas que dependen del estado elegido arriba. */}
                {(status === "standby" || standbyFrom || standbyUntil) && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
                    <div>
                      <FieldLabel>Standby desde</FieldLabel>
                      <DatePicker
                        value={standbyFrom}
                        onChange={setStandbyFrom}
                        placeholder="08-jul-2026"
                        label="Calendario de standby desde"
                      />
                    </div>
                    <div>
                      <FieldLabel>Vuelve a pendiente el</FieldLabel>
                      <DatePicker
                        value={standbyUntil}
                        onChange={setStandbyUntil}
                        placeholder="29-jul-2026"
                        label="Calendario de vuelve a pendiente"
                      />
                    </div>
                  </div>
                )}
                {(status === "programado" || scheduledDates) && (
                  <div>
                    <FieldLabel htmlFor="task-scheduled">Fechas programadas</FieldLabel>
                    <input
                      id="task-scheduled"
                      value={scheduledDates}
                      onChange={(e) => setScheduledDates(e.target.value)}
                      placeholder="29 y 30 de julio 2026"
                      className="input"
                    />
                  </div>
                )}
              </ModalSection>

              {/* ===== Quién la ejecuta: persona o agente ===== */}
              <ModalSection title="Quién la ejecuta" className="order-4">
                <div role="radiogroup" aria-label="Ejecutor" className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-2">
                  {EXECUTORS.map((ex) => {
                    const m = EXECUTOR_META[ex];
                    const active = executor === ex;
                    return (
                      <button
                        key={ex}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          if (ex === executor) return;
                          setExecutor(ex);
                          // Catálogos por agente: al cambiar de agente (o a
                          // cris/claw) el modelo elegido ya no aplica.
                          setAgentCfg((prev) => ({ ...prev, model: "" }));
                        }}
                        style={
                          active
                            ? {
                                borderColor: "var(--accent)",
                                background: "color-mix(in srgb, var(--accent) 12%, transparent)",
                              }
                            : undefined
                        }
                        className={cn(
                          "flex items-center justify-center gap-1.5 rounded-el border-el px-2 py-2 text-xs font-medium transition-colors",
                          active ? "text-ink" : "border-line text-mute hover:bg-panel2 hover:text-ink",
                        )}
                      >
                        <m.Icon className={cn("h-4 w-4 shrink-0", active && m.color)} />
                        <span className="truncate">{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </ModalSection>

              {/* ===== ClickUp (solo Patagonia): "Solo local" es un switch en
                  el encabezado; el cuerpo es el destino o una línea. ===== */}
              {area === "patagonia" && (
                <ModalSection
                  title="ClickUp"
                  className="order-6"
                  aside={
                    <button
                      type="button"
                      role="switch"
                      aria-checked={clickupLocal}
                      onClick={() => setClickupLocal((v) => !v)}
                      title="Vive únicamente en Hermes: no se crea ni sincroniza con ClickUp"
                      className="inline-flex items-center gap-2 text-xs font-medium text-mute transition-colors hover:text-ink"
                    >
                      Solo local
                      <span
                        aria-hidden
                        className={cn(
                          "relative h-4 w-7 rounded-full border-el transition-colors",
                          clickupLocal ? "border-accent bg-accent" : "border-line bg-panel2",
                        )}
                      >
                        <span
                          className={cn(
                            "absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full transition-all",
                            clickupLocal ? "left-[calc(100%-0.75rem)] bg-panel" : "left-0.5 bg-faint",
                          )}
                        />
                      </span>
                    </button>
                  }
                >
                  {clickupLocal ? (
                    <p className="text-xs text-mute">
                      Solo en Hermes, con el badge Local: no se crea ni se sincroniza con ClickUp
                      {isEdit && task?.clickupId ? " (se desvincula; la copia en ClickUp queda)" : ""}.
                    </p>
                  ) : (
                    hydratedKey === ctxKey && (
                      <ClickUpDestinationPicker
                        // Remount limpio al cambiar de tarea (o nueva↔edición):
                        // el picker fija su navegación una sola vez al montar.
                        key={ctxKey}
                        value={clickupParentId}
                        listId={clickupListId}
                        // Fuente de verdad para ubicar la tarea en ClickUp.
                        taskClickupId={task?.clickupId}
                        onChange={(parentId, lid) => {
                          setClickupParentId(parentId);
                          setClickupListId(lid);
                        }}
                      />
                    )
                  )}
                  {/* Estado de sync / link. También SIN clickupUrl: una
                      creación fallida no tiene URL y el error quedaba invisible. */}
                  {isEdit && (task?.clickupUrl || task?.clickupId || task?.clickupSyncError) && (
                    <div className="text-xs">
                      {task.clickupSyncError ? (
                        <p className="flex items-start gap-1.5 text-danger" title={task.clickupSyncError}>
                          <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
                          <span className="min-w-0 break-words">
                            Error de sync:{" "}
                            {task.clickupSyncError.length > 140
                              ? `${task.clickupSyncError.slice(0, 140)}…`
                              : task.clickupSyncError}
                            {!task.clickupId && " — se reintenta al volver a guardar."}
                          </span>
                        </p>
                      ) : (
                        <a
                          href={task.clickupUrl ?? `https://app.clickup.com/t/${task.clickupId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-accent hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Ver en ClickUp
                        </a>
                      )}
                    </div>
                  )}
                </ModalSection>
              )}

              {/* Pin de catch-up: necesita un id para persistir la marca. */}
              {isEdit && task && (
                <div className="order-7">
                  <CatchupNoteField key={task._id} task={task} />
                </div>
              )}
              </div>
            </div>

            {/* Footer: qué pasa al guardar (puente, si hay agente) + acciones. */}
            <div className="flex items-center gap-3 border-t border-line px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
              <div className="min-w-0 flex-1">
                {isDelegatedExecutor(executor) && AGENT_UI_ENABLED ? (
                  <BridgeStatusLine />
                ) : (
                  hasDraft && (
                    <button
                      type="button"
                      onClick={handleClearDraft}
                      title="Descarta lo escrito. Si solo cierras, se conserva para la próxima vez."
                      className="text-xs font-medium text-mute underline-offset-2 hover:text-ink hover:underline"
                    >
                      Vaciar
                    </button>
                  )
                )}
              </div>
              <button onClick={onClose} className="btn-secondary shrink-0">
                Cancelar
              </button>
              <button onClick={() => void handleSave()} disabled={saving} title="Ctrl + Enter" className="btn-primary shrink-0">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                {isEdit ? "Guardar" : "Crear tarea"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}

      {/* Panel de corridas del agente: por encima del modal (misma capa z). */}
      {isEdit && task && isDelegatedExecutor(task.executor) && AGENT_UI_ENABLED && (
        <AgentRunsPanel
          task={task}
          open={runsOpen}
          onClose={() => setRunsOpen(false)}
          onEditTask={() => setRunsOpen(false)}
        />
      )}
    </AnimatePresence>
  );
}
