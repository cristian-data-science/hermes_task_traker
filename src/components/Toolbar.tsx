import type { ComponentType, CSSProperties, ReactNode } from "react";
import {
  LayoutGrid,
  List as ListIcon,
  CalendarDays,
  Plus,
  Search,
  X,
  LogOut,
  Settings,
  Inbox,
  ClipboardCheck,
  Download,
  Sparkles,
  ChartColumn,
  Check,
  Menu,
  type LucideProps,
} from "lucide-react";
import { usePwaInstall } from "../hooks/usePwaInstall";
import { VIEW_MODES, type ViewMode } from "../hooks/useView";
import {
  AREAS,
  KANBAN_COLUMNS,
  AREA_META,
  STATUS_META,
  type Area,
  type Status,
} from "../lib/constants";
import { THEMES, THEME_META, type ThemeId } from "../hooks/useTheme";
import { cn } from "../lib/utils";
import { Popover, PopoverItem, PopoverLabel } from "./Popover";

/** Id del buscador (el atajo "/" lo enfoca). */
export const SEARCH_INPUT_ID = "buscar-tareas";
/** Hueco de la fila de filtros donde cada vista pone sus propias opciones. */
export const VIEW_ACTIONS_ID = "opciones-vista";

const VIEW_META: Record<
  ViewMode,
  { label: string; Icon: ComponentType<LucideProps> }
> = {
  kanban: { label: "Tablero", Icon: LayoutGrid },
  list: { label: "Lista", Icon: ListIcon },
  calendar: { label: "Calendario", Icon: CalendarDays },
  catchup: { label: "Catch-up", Icon: ClipboardCheck },
  insights: { label: "Insights", Icon: ChartColumn },
  agente: { label: "Agente", Icon: Sparkles },
};

interface ToolbarProps {
  view: ViewMode;
  onViewChange: (v: ViewMode) => void;
  /** Buscador y filtros: solo en las vistas donde de verdad filtran. */
  showFilters: boolean;
  search: string;
  onSearchChange: (s: string) => void;
  areaFilter: Area | "all";
  onAreaFilterChange: (a: Area | "all") => void;
  statusFilter: Status | "all";
  onStatusFilterChange: (s: Status | "all") => void;
  isFiltering: boolean;
  onClearFilters: () => void;
  onNewTask: () => void;
  theme: ThemeId;
  onThemeChange: (t: ThemeId) => void;
  onLogout: () => void;
  totalCount: number;
  pendingCount: number;
  /** Días de completadas incluidos en el total, si quedan anteriores sin cargar. */
  partialDays?: number;
  /** Áreas ocultas (no se muestran sus chips de filtro). */
  hiddenAreas: string[];
  onOpenSettings: () => void;
  /** Abre la bandeja de tareas de ClickUp asignadas a mí y sin trackear. */
  onOpenAssignedInbox: () => void;
}

/** Logo de Cris Agent Task: prompt de terminal + cursor. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "grid shrink-0 place-items-center rounded-el border-el border-line bg-accent text-acfg shadow-el",
        className ?? "h-8 w-8",
      )}
    >
      <svg viewBox="0 0 24 24" className="h-[62%] w-[62%]" fill="none">
        <path
          d="M5 6l6 6-6 6"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="13" y="16" width="7" height="3" rx="0.5" fill="currentColor" />
      </svg>
    </div>
  );
}

const iconButton =
  "grid h-9 w-9 shrink-0 place-items-center rounded-el text-mute transition-colors hover:bg-panel2 hover:text-ink";

/**
 * Cabecera: una fila para moverse y actuar, otra para filtrar. En el teléfono
 * las vistas bajan a una barra inferior, al alcance del pulgar.
 */
export function Toolbar(props: ToolbarProps) {
  const { view, onViewChange, showFilters, hiddenAreas } = props;
  // El hook ya filtra desktop (pointer coarse): en escritorio no aparece.
  const { canInstall, install } = usePwaInstall();

  return (
    <>
      <header className="sticky top-0 z-30 shrink-0 border-b border-line bg-panel/95">
        <div className="mx-auto max-w-[1600px] px-2.5 py-2 sm:px-6 lg:px-8">
          {/* Fila 1: marca · vistas · buscador · acciones */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex shrink-0 items-center gap-2.5">
              <BrandMark />
              <div className="hidden xl:block">
                <h1 className="font-display text-sm font-bold leading-tight text-ink">
                  Cris Agent <span className="text-accent">Task</span>
                </h1>
                <p className="text-[11px] leading-tight text-mute">
                  {props.pendingCount} activas ·{" "}
                  {props.partialDays === undefined
                    ? `${props.totalCount} total`
                    : `${props.totalCount} en ${props.partialDays} días`}
                </p>
              </div>
            </div>

            <nav aria-label="Vistas" className="hidden items-center gap-0.5 sm:flex">
              {VIEW_MODES.map((v, i) => {
                const { label, Icon } = VIEW_META[v];
                const active = view === v;
                return (
                  <button
                    key={v}
                    onClick={() => onViewChange(v)}
                    aria-label={label}
                    aria-pressed={active}
                    title={`${label} (${i + 1})`}
                    className={cn(
                      "flex h-9 items-center gap-1.5 rounded-el px-2.5 text-[13px] font-medium transition-colors",
                      active
                        ? "bg-accent/15 text-ink"
                        : "text-mute hover:bg-panel2 hover:text-ink",
                    )}
                  >
                    <Icon className={cn("h-4 w-4", active && "text-accent")} />
                    <span className="hidden lg:inline">{label}</span>
                  </button>
                );
              })}
            </nav>

            {showFilters ? (
              <SearchField value={props.search} onChange={props.onSearchChange} />
            ) : (
              <span className="flex-1" />
            )}

            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
              <button
                onClick={props.onOpenAssignedInbox}
                className={iconButton}
                title="Asignadas a mí en ClickUp sin trackear"
                aria-label="Asignadas a mí en ClickUp sin trackear"
              >
                <Inbox className="h-[18px] w-[18px]" />
              </button>

              <Popover
                label="Menú"
                trigger={<Menu className="h-[18px] w-[18px]" />}
                triggerClassName={(open) =>
                  cn(iconButton, open && "bg-panel2 text-ink")
                }
              >
                {(close) => (
                  <>
                    <PopoverLabel>Tema</PopoverLabel>
                    {THEMES.map((t) => {
                      const { label, Icon } = THEME_META[t];
                      const active = props.theme === t;
                      return (
                        <PopoverItem
                          key={t}
                          active={active}
                          aria-pressed={active}
                          onClick={() => props.onThemeChange(t)}
                          icon={<Icon className="h-4 w-4 shrink-0 text-mute" />}
                          aside={active && <Check className="h-4 w-4 text-accent" />}
                        >
                          {label}
                        </PopoverItem>
                      );
                    })}
                    <div className="my-1.5 border-t border-line" />
                    {canInstall && (
                      <PopoverItem
                        onClick={() => {
                          close();
                          void install();
                        }}
                        icon={<Download className="h-4 w-4 shrink-0 text-mute" />}
                      >
                        Instalar app
                      </PopoverItem>
                    )}
                    <PopoverItem
                      onClick={() => {
                        close();
                        props.onOpenSettings();
                      }}
                      icon={<Settings className="h-4 w-4 shrink-0 text-mute" />}
                    >
                      Configuración
                    </PopoverItem>
                    <PopoverItem
                      danger
                      onClick={props.onLogout}
                      icon={<LogOut className="h-4 w-4 shrink-0 text-mute" />}
                    >
                      Cerrar sesión
                    </PopoverItem>
                    <p className="mt-1.5 hidden border-t border-line px-2 pb-0.5 pt-2 text-[11px] leading-relaxed text-faint sm:block">
                      Atajos: <b>N</b> nueva · <b>/</b> buscar · <b>1</b> a{" "}
                      <b>{VIEW_MODES.length}</b> vistas
                    </p>
                  </>
                )}
              </Popover>

              <button
                onClick={props.onNewTask}
                className="btn-primary ml-1 h-9 px-2.5 sm:px-3.5"
                title="Nueva tarea (N)"
                aria-label="Nueva tarea"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Nueva</span>
              </button>
            </div>
          </div>

          {/* Fila 2: filtros (scroll contenido) + opciones de la vista */}
          {showFilters && (
            <div className="mt-2 flex items-center gap-2">
              <div
                role="group"
                aria-label="Filtros"
                className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5"
              >
                {AREAS.filter((a) => !hiddenAreas.includes(a)).map((a) => {
                  const { label, Icon, tone } = AREA_META[a];
                  const active = props.areaFilter === a;
                  return (
                    <FilterChip
                      key={a}
                      active={active}
                      tone={tone}
                      onClick={() => props.onAreaFilterChange(active ? "all" : a)}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </FilterChip>
                  );
                })}
                <span className="mx-1 h-4 w-px shrink-0 bg-line" />
                {KANBAN_COLUMNS.map((s) => {
                  const { label, Icon, tone } = STATUS_META[s];
                  const active = props.statusFilter === s;
                  return (
                    <FilterChip
                      key={s}
                      active={active}
                      tone={tone}
                      onClick={() => props.onStatusFilterChange(active ? "all" : s)}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </FilterChip>
                  );
                })}
                {props.isFiltering && (
                  <button
                    onClick={props.onClearFilters}
                    className="inline-flex shrink-0 items-center gap-1 px-1.5 py-1 text-xs font-semibold text-accent hover:underline"
                  >
                    <X className="h-3.5 w-3.5" />
                    Limpiar
                  </button>
                )}
              </div>
              <div id={VIEW_ACTIONS_ID} className="flex shrink-0 items-center gap-1.5" />
            </div>
          )}
        </div>
      </header>

      {/* Vistas en el teléfono: barra inferior */}
      <nav
        aria-label="Vistas"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] sm:hidden"
      >
        {VIEW_MODES.map((v) => {
          const { label, Icon } = VIEW_META[v];
          const active = view === v;
          return (
            <button
              key={v}
              onClick={() => onViewChange(v)}
              aria-label={label}
              aria-pressed={active}
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center gap-1 py-2 text-[10px] font-medium",
                active ? "text-accent" : "text-mute",
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="max-w-full truncate">{label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}

function SearchField({
  value,
  onChange,
}: {
  value: string;
  onChange: (s: string) => void;
}) {
  return (
    <div className="relative min-w-0 flex-1 sm:ml-auto sm:max-w-xs">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
      <input
        id={SEARCH_INPUT_ID}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          onChange("");
          e.currentTarget.blur();
        }}
        placeholder="Buscar tareas…"
        aria-label="Buscar tareas"
        className="input h-9 pl-9 pr-8"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Limpiar búsqueda"
          className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-faint transition-colors hover:bg-panel2 hover:text-ink"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : (
        <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-line px-1.5 text-[11px] text-faint lg:block">
          /
        </kbd>
      )}
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  tone,
  children,
}: {
  active: boolean;
  onClick: () => void;
  tone: string;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      style={{ "--tone": tone } as CSSProperties}
      className={cn(
        "chip shrink-0",
        active && "tone-chip px-2.5 py-[0.28rem] text-xs",
      )}
    >
      {children}
    </button>
  );
}
