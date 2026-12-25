/**
 * Configuración del agente (contrato y carpetas). Va plegada al final de la
 * vista: se toca de vez en cuando y no debe competir con el trabajo en curso.
 */
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import {
  ChartColumn,
  ChevronDown,
  CircleDot,
  Folder,
  GitBranch,
  Settings2,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import type { Doc } from "~/convex/_generated/dataModel";
import { api } from "~/convex/_generated/api";
import { useAuth } from "../../hooks/useAuth";
import type { Area } from "../../lib/constants";
import { cn } from "../../lib/utils";
import { AgentContractSection } from "../AgentContractSection";
import { useStoredOpen } from "./useStoredOpen";

export function AgentConfig() {
  const { token } = useAuth();
  const [open, toggle] = useStoredOpen("agent-config-open", false);
  const seedWorkspaces = useMutation(api.agent.seedWorkspaces);

  // Sembrar carpetas la primera vez (idempotente). Corre aunque la sección
  // esté plegada: el selector de carpetas al delegar usa el mismo registro.
  useEffect(() => {
    if (token) void seedWorkspaces({ sessionToken: token }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <section className="border-t border-line pt-3">
      <h3>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          className="flex w-full items-center gap-2 py-1 text-left text-sm font-semibold text-ink"
        >
          <ChevronDown
            className={cn("h-4 w-4 shrink-0 text-faint transition-transform", open && "rotate-180")}
          />
          <Settings2 className="h-4 w-4 shrink-0 text-faint" />
          Configuración
          <span className="font-normal text-faint">contrato y carpetas</span>
        </button>
      </h3>
      {open && (
        <div className="mt-2 space-y-4">
          <AgentContractSection />
          <WorkspacesSection />
        </div>
      )}
    </section>
  );
}

/** Carpetas donde puede trabajar el agente, separadas por mundo (Git o local). */
function WorkspacesSection() {
  const { token } = useAuth();
  const raw = useQuery(api.agent.listWorkspaces, token ? { sessionToken: token } : "skip");
  // Orden alfabético: la base las devuelve por área, y así cuesta buscar a ojo.
  const workspaces = useMemo(
    () =>
      [...(raw ?? [])].sort((a, b) =>
        a.label.localeCompare(b.label, "es", { sensitivity: "base" }),
      ),
    [raw],
  );
  const updateWorkspace = useMutation(api.agent.updateWorkspace);
  const removeWorkspace = useMutation(api.agent.removeWorkspace);
  const addWorkspace = useMutation(api.agent.addWorkspace);

  async function toggleWs(ws: Doc<"agentWorkspaces">) {
    try {
      await updateWorkspace({ sessionToken: token!, id: ws._id, enabled: !ws.enabled });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo actualizar");
    }
  }

  async function removeWs(ws: Doc<"agentWorkspaces">) {
    if (!confirm(`¿Quitar "${ws.label}" del registro de carpetas?`)) return;
    try {
      await removeWorkspace({ sessionToken: token!, id: ws._id });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo eliminar");
    }
  }

  if (raw === undefined) {
    return <div className="h-20 animate-pulse rounded-el bg-panel2" aria-label="Cargando carpetas" />;
  }

  return (
    <div>
      <h4 className="text-xs font-semibold text-ink">Carpetas del agente</h4>
      <p className="mb-2 mt-0.5 text-xs text-faint">
        Las tareas de desarrollo usan solo repos Git; los reportes, solo carpetas locales.
      </p>
      <div className="space-y-2">
        <WorkspaceGroup
          storageKey="agent-ws-dev-open"
          title="Desarrollo"
          subtitle="repos Git de git_provisorio"
          Icon={GitBranch}
          tone="text-sky-600 dark:text-sky-400"
          vcs="git"
          items={workspaces.filter((w) => w.vcs === "git")}
          onToggle={toggleWs}
          onRemove={removeWs}
          onAdd={async (input) => {
            await addWorkspace({
              sessionToken: token!,
              ...input,
              vcs: "git",
              types: ["desarrollo", "analisis", "ops", "otro"],
            });
          }}
        />
        <WorkspaceGroup
          storageKey="agent-ws-rep-open"
          title="Reportes"
          subtitle="carpetas locales de C:\mcp_servers (sin git)"
          Icon={ChartColumn}
          tone="text-amber-600 dark:text-amber-400"
          vcs="ninguno"
          items={workspaces.filter((w) => w.vcs === "ninguno")}
          onToggle={toggleWs}
          onRemove={removeWs}
          onAdd={async (input) => {
            await addWorkspace({
              sessionToken: token!,
              ...input,
              vcs: "ninguno",
              types: ["reporte", "analisis", "otro"],
            });
          }}
        />
      </div>
    </div>
  );
}

/**
 * Grupo colapsable de carpetas (Desarrollo / Reportes). Cerrado por defecto
 * (el estado se recuerda en localStorage): 38 carpetas sueltas eran ruido.
 * Incluye alta de carpetas nuevas directamente en su grupo (el vcs queda
 * fijado por el grupo, así nunca se mezclan mundos).
 */
function WorkspaceGroup({
  storageKey,
  title,
  subtitle,
  Icon,
  tone,
  vcs,
  items,
  onToggle,
  onRemove,
  onAdd,
}: {
  storageKey: string;
  title: string;
  subtitle: string;
  Icon: typeof GitBranch;
  tone: string;
  vcs: "git" | "ninguno";
  items: Doc<"agentWorkspaces">[];
  onToggle: (ws: Doc<"agentWorkspaces">) => Promise<void>;
  onRemove: (ws: Doc<"agentWorkspaces">) => Promise<void>;
  onAdd: (input: { path: string; label: string; area: Area }) => Promise<void>;
}) {
  const [open, toggleOpen] = useStoredOpen(storageKey, false);
  const [adding, setAdding] = useState(false);
  const [path, setPath] = useState("");
  const [label, setLabel] = useState("");
  const [area, setArea] = useState<Area>("patagonia");
  const [saving, setSaving] = useState(false);

  async function handleAdd() {
    if (!path.trim()) {
      toast.error("Pega la ruta completa de la carpeta");
      return;
    }
    setSaving(true);
    try {
      const cleanPath = path.trim().replace(/[\\/]+$/, "");
      await onAdd({
        path: cleanPath,
        label: label.trim() || cleanPath.split(/[\\/]/).pop() || cleanPath,
        area,
      });
      toast.success("Carpeta agregada");
      setPath("");
      setLabel("");
      setAdding(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo agregar");
    } finally {
      setSaving(false);
    }
  }

  const activeCount = items.filter((w) => w.enabled).length;
  return (
    <div className="overflow-hidden rounded-el border-el border-line">
      <button
        onClick={toggleOpen}
        aria-expanded={open}
        className="flex w-full items-center gap-2 bg-panel2/40 px-3 py-2.5 text-left transition-colors hover:bg-panel2"
      >
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-faint transition-transform",
            open && "rotate-180",
          )}
        />
        <Icon className={cn("h-4 w-4 shrink-0", tone)} />
        <span className="text-xs font-semibold text-ink">{title}</span>
        <span className="hidden truncate text-[11px] text-faint sm:inline">· {subtitle}</span>
        <span className="ml-auto shrink-0 text-[11px] text-faint">
          {activeCount} de {items.length} activas
        </span>
      </button>
      {open && (
        <div className="p-2">
          {/* Alta de carpeta dentro de este grupo */}
          <div className="mb-2 px-1">
            {adding ? (
              <div className="space-y-1.5 rounded-el border-el border-line bg-panel p-2">
                <input
                  value={path}
                  onChange={(e) => setPath(e.target.value)}
                  placeholder={
                    vcs === "git"
                      ? "C:\\Users\\patag\\git_provisorio\\nuevo_repo"
                      : "C:\\mcp_servers\\Nuevo Reporte"
                  }
                  autoFocus
                  aria-label="Ruta completa de la carpeta"
                  className="input font-mono text-xs"
                />
                <div className="flex flex-wrap gap-1.5">
                  <input
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="Nombre (opcional — si no, el de la carpeta)"
                    aria-label="Nombre de la carpeta"
                    className="input flex-1 text-xs"
                  />
                  <select
                    value={area}
                    onChange={(e) => setArea(e.target.value as Area)}
                    aria-label="Área"
                    className="input w-auto text-xs"
                  >
                    <option value="patagonia">Patagonia</option>
                    <option value="datacef">Datacef</option>
                    <option value="personal">Personal</option>
                  </select>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => void handleAdd()}
                    disabled={saving}
                    className="btn-primary px-2.5 py-1 text-[11px]"
                  >
                    {saving ? "Guardando…" : "Agregar"}
                  </button>
                  <button
                    onClick={() => setAdding(false)}
                    className="btn-ghost border-el px-2.5 py-1 text-[11px] text-mute"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setAdding(true)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-mute transition-colors hover:text-ink"
              >
                + Agregar carpeta a {title.toLowerCase()}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((ws) => (
              <div
                key={ws._id}
                className={cn(
                  "flex items-center gap-2 rounded-el border-el px-2.5 py-2",
                  ws.enabled
                    ? "border-line bg-panel2/40"
                    : "border-dashed border-line",
                )}
              >
                <Folder className="h-3.5 w-3.5 shrink-0 text-faint" />
                <div className="min-w-0 flex-1">
                  <p className={cn("truncate text-xs font-medium", ws.enabled ? "text-ink" : "text-faint")}>
                    {ws.label}
                    {!ws.enabled && " (deshabilitada)"}
                  </p>
                  <p className="truncate font-mono text-[10px] text-faint" title={ws.path}>
                    {ws.path}
                  </p>
                </div>
                <button
                  onClick={() => void onToggle(ws)}
                  title={ws.enabled ? "Deshabilitar" : "Habilitar"}
                  aria-label={`${ws.enabled ? "Deshabilitar" : "Habilitar"} ${ws.label}`}
                  className="grid h-8 w-8 place-items-center rounded-el text-faint hover:bg-panel hover:text-ink"
                >
                  <CircleDot
                    className={cn("h-3.5 w-3.5", ws.enabled && "text-emerald-500")}
                  />
                </button>
                <button
                  onClick={() => void onRemove(ws)}
                  title="Quitar del registro"
                  aria-label={`Quitar ${ws.label} del registro`}
                  className="grid h-8 w-8 place-items-center rounded-el text-faint hover:bg-panel hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {items.length === 0 && (
              <p className="col-span-full px-1 py-2 text-[11px] text-faint">
                Sin carpetas en este grupo. Agrega la primera con el botón de arriba.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
