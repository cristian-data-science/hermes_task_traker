import {
  lazy,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useQuery } from "convex/react";
import { ClipboardList, Loader2, SearchX, WifiOff } from "lucide-react";
import { useAuth, AuthProvider } from "./hooks/useAuth";
import { useTheme, type ThemeId } from "./hooks/useTheme";
import { useOnlineStatus, useIsMobileLike } from "./hooks/useOnlineStatus";
import { useShortcuts } from "./hooks/useShortcuts";
import {
  OlderTasksButton,
  OlderTasksProvider,
  recentSince,
  useOlderNeeds,
  useOlderTasks,
} from "./hooks/useOlderTasks";
import { useStableDocs } from "./hooks/useStableDocs";
import { useSubtaskCounts } from "./hooks/useSubtaskCounts";
import { useView, VIEW_MODES } from "./hooks/useView";
import { api } from "~/convex/_generated/api";
import type { Doc } from "~/convex/_generated/dataModel";
import type { Area, Status } from "./lib/constants";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { KanbanView } from "./components/KanbanView";
import { TasksSkeleton, ViewFallback } from "./components/Skeletons";
import { ThemedBackground } from "./components/ThemedBackground";
import { SEARCH_INPUT_ID, Toolbar } from "./components/Toolbar";
import { cn, isSuperUrgent } from "./lib/utils";

// Todo lo que no es el tablero se descarga aparte: el arranque no paga los
// gráficos de Insights ni los modales de ClickUp.
const loadTaskModal = () => import("./components/TaskModal");
const TaskModal = lazy(() => loadTaskModal().then((m) => ({ default: m.TaskModal })));
const LoginScreen = lazy(() =>
  import("./components/LoginScreen").then((m) => ({ default: m.LoginScreen })),
);
const ListView = lazy(() =>
  import("./components/ListView").then((m) => ({ default: m.ListView })),
);
const CalendarView = lazy(() =>
  import("./components/CalendarView").then((m) => ({ default: m.CalendarView })),
);
const CatchupView = lazy(() =>
  import("./components/CatchupView").then((m) => ({ default: m.CatchupView })),
);
const InsightsView = lazy(() =>
  import("./components/InsightsView").then((m) => ({ default: m.InsightsView })),
);
const AgentView = lazy(() =>
  import("./components/AgentView").then((m) => ({ default: m.AgentView })),
);
const AssignedInboxModal = lazy(() =>
  import("./components/AssignedInboxModal").then((m) => ({ default: m.AssignedInboxModal })),
);
const ClickUpSettings = lazy(() =>
  import("./components/ClickUpSettings").then((m) => ({ default: m.ClickUpSettings })),
);
const ClickUpSyncPage = lazy(() =>
  import("./components/ClickUpSyncPage").then((m) => ({ default: m.ClickUpSyncPage })),
);

/** Referencias fijas para "todavía no hay datos" (un `[]` nuevo rompería memo). */
const NO_TASKS: Doc<"tasks">[] = [];
const NO_AREAS: string[] = [];

/** true desde la primera vez que `open` lo fue: monta tarde, conserva estado. */
function useOnceOpen(open: boolean): boolean {
  const seen = useRef(false);
  if (open) seen.current = true;
  return seen.current;
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}

/** Capa interna: consume el contexto de auth para decidir login vs dashboard. */
function AppShell() {
  const { isLoading, isAuthenticated, signIn, signOut } = useAuth();
  const { theme, setTheme } = useTheme();

  const splash = (
    <div className="flex min-h-screen items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-accent" />
    </div>
  );

  return (
    <>
      {/* Fondo animado sutil, cambia con el tema */}
      <ThemedBackground theme={theme} />

      {isLoading ? (
        splash
      ) : !isAuthenticated ? (
        <Suspense fallback={splash}>
          <LoginScreen signIn={signIn} />
        </Suspense>
      ) : (
        <Dashboard
          theme={theme}
          onThemeChange={setTheme}
          onLogout={() => void signOut()}
        />
      )}
    </>
  );
}

/** Dashboard principal (cuando hay sesión). */
function Dashboard({
  theme,
  onThemeChange,
  onLogout,
}: {
  theme: ThemeId;
  onThemeChange: (t: ThemeId) => void;
  onLogout: () => void;
}) {
  const { token } = useAuth();
  // Siempre cargadas: abiertas y completadas recientes. Las anteriores son la
  // mayor parte de la tabla y se piden solo cuando algo en pantalla las usa.
  const [since] = useState(recentSince);
  const board = useQuery(
    api.tasks.board,
    token ? { sessionToken: token, since } : "skip",
  );
  const clickupState = useQuery(
    api.settings.getClickupState,
    token ? { sessionToken: token } : "skip",
  );
  const hiddenAreas = clickupState?.hiddenAreas ?? NO_AREAS;

  // Estado UI
  const [view, setView] = useView();
  const [search, setSearch] = useState("");
  // El campo responde al instante; el tablero se actualiza apenas puede.
  const query = useDeferredValue(search);
  const [areaFilter, setAreaFilter] = useState<Area | "all">("all");
  const [statusFilter, setStatusFilter] = useState<Status | "all">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [assignedInboxOpen, setAssignedInboxOpen] = useState(false);
  /** Página activa: tablero de tareas o página de sync ClickUp. */
  const [page, setPage] = useState<"board" | "clickup-sync">("board");
  const [editingTask, setEditingTask] = useState<Doc<"tasks"> | null>(null);
  const [newDefaults, setNewDefaults] = useState<{
    status?: Status;
    area?: Area;
  }>({});

  const taskModalReady = useOnceOpen(modalOpen);
  const settingsReady = useOnceOpen(settingsOpen);
  const inboxReady = useOnceOpen(assignedInboxOpen);

  // Con el tablero ya pintado, traer el modal: el primer clic no espera la red.
  useEffect(() => {
    const id = window.setTimeout(() => void loadTaskModal().catch(() => {}), 1500);
    return () => window.clearTimeout(id);
  }, []);

  const lastCatchupAt = board?.lastCatchupAt ?? null;
  const { needed, need, request } = useOlderNeeds(view);
  const wantsOlder =
    !!board?.hasOlder &&
    (needed ||
      search.trim() !== "" ||
      statusFilter === "completado" ||
      view === "calendar" ||
      // Sugiere lo completado desde el último catch-up, aunque sea antiguo.
      (view === "catchup" && lastCatchupAt !== null && lastCatchupAt < since));
  const older = useQuery(
    api.tasks.completedBefore,
    token && wantsOlder ? { sessionToken: token, before: since } : "skip",
  );
  const olderState = !board?.hasOlder
    ? "none"
    : !wantsOlder
      ? "available"
      : older
        ? "loaded"
        : "loading";

  const { all, olderOnly } = useMemo(() => {
    if (!board) return { all: undefined, olderOnly: NO_TASKS };
    // Las pineadas antiguas ya vienen en el tablero.
    const ids = new Set<string>(board.tasks.map((t) => t._id));
    const olderOnly = older?.filter((t) => !ids.has(t._id)) ?? NO_TASKS;
    return {
      all: [...board.tasks, ...olderOnly].sort(
        (a, b) => a._creationTime - b._creationTime,
      ),
      olderOnly,
    };
  }, [board, older]);
  const loaded = useStableDocs(all);
  const tasks = loaded ?? NO_TASKS;
  const counts = useSubtaskCounts(
    board?.tasks ?? NO_TASKS,
    olderOnly,
    view === "kanban" || view === "list",
  );

  // Filtrado (incluye ocultar áreas marcadas como ocultas — solo visualización)
  const filteredTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const hiddenSet = new Set(hiddenAreas);
    return tasks.filter((t) => {
      // Capa "súper urgente": no conversa con los filtros. Da lo mismo la
      // búsqueda, el área, el estado o que su área esté oculta: siempre se
      // muestra (y cada vista la ancla primera — ver KanbanView/ListView).
      if (isSuperUrgent(t)) return true;
      if (hiddenSet.has(t.area)) return false;
      if (areaFilter !== "all" && t.area !== areaFilter) return false;
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (q) {
        const hay = `${t.title} ${t.notes ?? ""} ${t.requestedBy ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, query, areaFilter, statusFilter, hiddenAreas]);

  const pendingCount = useMemo(
    () =>
      tasks.filter(
        (t) => t.status !== "completado" && !hiddenAreas.includes(t.area),
      ).length,
    [tasks, hiddenAreas],
  );
  // Con corte propio: el tablero también trae pineadas antiguas y, al buscar, el
  // historial completo.
  const doneCount = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.status === "completado" &&
          (t.completedAt ?? 0) >= since &&
          !hiddenAreas.includes(t.area),
      ).length,
    [tasks, since, hiddenAreas],
  );

  // Estables: las tarjetas memorizadas dependen de que no cambien.
  const openNew = useCallback((status?: Status, area?: Area) => {
    setEditingTask(null);
    setNewDefaults({ status, area });
    setModalOpen(true);
  }, []);
  const openEdit = useCallback((task: Doc<"tasks">) => {
    setEditingTask(task);
    setNewDefaults({});
    setModalOpen(true);
  }, []);
  const newInArea = useCallback((area: Area) => openNew(undefined, area), [openNew]);
  const clearFilters = useCallback(() => {
    setSearch("");
    setAreaFilter("all");
    setStatusFilter("all");
  }, []);

  useShortcuts(
    (key) => {
      if (key === "/") {
        const el = document.getElementById(SEARCH_INPUT_ID);
        el?.focus();
        return !!el;
      }
      if (key === "n") {
        openNew();
        return true;
      }
      const target = VIEW_MODES[Number(key) - 1];
      if (target) setView(target);
      return !!target;
    },
    page === "board" && !modalOpen && !settingsOpen && !assignedInboxOpen,
  );

  // Banner offline: gate móvil — en desktop no se muestra nunca.
  const online = useOnlineStatus();
  const isMobileLike = useIsMobileLike();

  const isBoard = view === "kanban";
  const usesTasks = isBoard || view === "list" || view === "calendar";
  const isFiltering =
    query.trim() !== "" || areaFilter !== "all" || statusFilter !== "all";

  return (
    <OlderTasksProvider state={olderState} request={request} need={need}>
    <div
      className={cn(
        page === "clickup-sync"
          ? "flex h-screen flex-col overflow-hidden"
          : "min-h-screen",
        // Tablero en escritorio: ocupa justo la pantalla y scrollea cada
        // columna, así los encabezados quedan siempre a la vista.
        page === "board" &&
          isBoard &&
          "sm:flex sm:h-dvh sm:min-h-0 sm:flex-col sm:overflow-hidden",
      )}
    >
      {/* Banner offline — SOLO teléfono (la web de escritorio no cambia). */}
      {!online && isMobileLike && (
        <div
          role="status"
          className="sticky top-0 z-[45] flex items-center justify-center gap-2 bg-panel2 px-3 py-1.5 text-xs font-medium text-mute"
        >
          <WifiOff className="h-3.5 w-3.5" />
          Sin conexión — reconectando…
        </div>
      )}
      <Toolbar
        view={view}
        onViewChange={(v) => {
          setPage("board");
          setView(v);
        }}
        showFilters={page === "board" && usesTasks}
        search={search}
        onSearchChange={setSearch}
        areaFilter={areaFilter}
        onAreaFilterChange={setAreaFilter}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        isFiltering={isFiltering}
        onClearFilters={clearFilters}
        onNewTask={() => openNew()}
        theme={theme}
        onThemeChange={onThemeChange}
        onLogout={onLogout}
        doneCount={doneCount}
        pendingCount={pendingCount}
        hiddenAreas={hiddenAreas}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenAssignedInbox={() => setAssignedInboxOpen(true)}
      />

      {page === "clickup-sync" ? (
        <Suspense fallback={<ViewFallback />}>
          <ClickUpSyncPage onBack={() => setPage("board")} />
        </Suspense>
      ) : (
        <main
          className={cn(
            "mx-auto w-full max-w-[1600px] px-2.5 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:pb-6 lg:px-8",
            isBoard && "sm:flex sm:min-h-0 sm:flex-1 sm:flex-col sm:pb-3",
          )}
        >
          <ErrorBoundary resetKey={view}>
            <Suspense fallback={<ViewFallback />}>
              {usesTasks && !loaded ? (
                <TasksSkeleton view={view} />
              ) : (
                <div
                  key={view}
                  className={cn(
                    "animate-fade-in",
                    isBoard && "sm:flex sm:min-h-0 sm:flex-1 sm:flex-col",
                  )}
                >
                  {usesTasks && filteredTasks.length === 0 && (
                    <EmptyState
                      filtered={tasks.length > 0 && isFiltering}
                      onClear={clearFilters}
                      onNew={() => openNew()}
                    />
                  )}
                  {view === "kanban" ? (
                    <KanbanView
                      tasks={filteredTasks}
                      allTasks={tasks}
                      counts={counts}
                      onEditTask={openEdit}
                      onNewTask={openNew}
                    />
                  ) : view === "list" ? (
                    filteredTasks.length > 0 && (
                      <ListView
                        tasks={filteredTasks}
                        hiddenAreas={hiddenAreas}
                        hideEmpty={isFiltering}
                        counts={counts}
                        onEditTask={openEdit}
                        onNewTask={newInArea}
                      />
                    )
                  ) : view === "calendar" ? (
                    <CalendarView tasks={filteredTasks} onEditTask={openEdit} />
                  ) : view === "agente" ? (
                    // Centro de mando de la delegación (solo web): consulta su
                    // propia data (agentOverview) y no conversa con los filtros.
                    <AgentView />
                  ) : view === "insights" ? (
                    // Dashboard de análisis global: trae su propio dataset y
                    // filtros propios, independientes de los del tablero.
                    <InsightsView />
                  ) : (
                    // Lista completa: un pin se ve aunque haya filtros activos.
                    <CatchupView
                      tasks={tasks}
                      lastAt={lastCatchupAt}
                      onEditTask={openEdit}
                    />
                  )}
                </div>
              )}
            </Suspense>
          </ErrorBoundary>
        </main>
      )}

      <Suspense fallback={null}>
        {inboxReady && (
          <AssignedInboxModal
            open={assignedInboxOpen}
            onClose={() => setAssignedInboxOpen(false)}
          />
        )}
        {taskModalReady && (
          <TaskModal
            task={editingTask}
            open={modalOpen}
            onClose={() => setModalOpen(false)}
            defaultStatus={newDefaults.status}
            defaultArea={newDefaults.area}
            hiddenAreas={hiddenAreas}
          />
        )}
        {settingsReady && (
          <ClickUpSettings
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            onGoToSync={() => setPage("clickup-sync")}
          />
        )}
      </Suspense>
    </div>
    </OlderTasksProvider>
  );
}

/** Sin tareas que mostrar: distingue "filtraste de más" de "no hay nada". */
function EmptyState({
  filtered,
  onClear,
  onNew,
}: {
  filtered: boolean;
  onClear: () => void;
  onNew: () => void;
}) {
  const { state } = useOlderTasks();
  if (state === "loading") {
    return (
      <p className="my-6 text-center text-sm text-mute">
        Buscando también en las completadas anteriores…
      </p>
    );
  }
  const partial = state === "available";
  const Icon = filtered ? SearchX : ClipboardList;
  return (
    <div className="mx-auto my-6 max-w-sm text-center">
      <Icon className="mx-auto mb-2 h-8 w-8 text-faint" />
      <p className="font-medium text-ink">
        {filtered
          ? "Ninguna tarea coincide con los filtros"
          : partial
            ? "Sin tareas abiertas ni completadas recientes"
            : "Aún no hay tareas"}
      </p>
      <OlderTasksButton className="btn-ghost mt-3 mr-2" />
      <button
        onClick={filtered ? onClear : onNew}
        className={cn("mt-3", filtered ? "btn-secondary" : "btn-primary")}
      >
        {filtered ? "Limpiar filtros" : partial ? "Nueva tarea" : "Crear tu primera tarea"}
      </button>
    </div>
  );
}
