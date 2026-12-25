import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Minus } from "lucide-react";
import { num } from "../../lib/insights";
import { cn } from "../../lib/utils";

/** Indicador principal con su cambio frente al período anterior. */
export function Kpi({
  label,
  value,
  hint,
  now,
  before,
  format = num,
  better,
}: {
  label: string;
  value: string;
  hint: string;
  now: number | null;
  /** undefined = no hay con qué comparar. */
  before: number | null | undefined;
  /** Escribe la magnitud del cambio con su unidad. */
  format?: (n: number) => string;
  /** Qué dirección es buena noticia. */
  better: "up" | "down";
}) {
  const diff = now !== null && before != null ? now - before : null;
  const good = diff !== null && diff !== 0 && diff > 0 === (better === "up");
  const Icon = diff === null || diff === 0 ? Minus : diff > 0 ? ArrowUp : ArrowDown;
  return (
    <div className="rounded-el-lg border-el border-line bg-panel p-3 shadow-el sm:p-4">
      <p className="text-xs font-medium text-mute">{label}</p>
      <p className="mt-1 text-2xl font-semibold leading-tight text-ink sm:text-3xl">{value}</p>
      <p className="mt-1 text-xs leading-snug text-mute">{hint}</p>
      {diff !== null && (
        <p className="mt-2 flex items-start gap-1 text-xs leading-snug text-ink">
          <Icon
            aria-hidden
            className="mt-px h-3.5 w-3.5 shrink-0"
            style={{
              color:
                diff === 0
                  ? "var(--muted)"
                  : good
                    ? "var(--status-completado)"
                    : "var(--danger)",
            }}
          />
          <span>
            {diff === 0
              ? "Igual que antes"
              : `${format(Math.abs(diff))} ${diff > 0 ? "más" : "menos"} (${good ? "mejor" : "peor"})`}
          </span>
        </p>
      )}
    </div>
  );
}

const OPEN_KEY = "insights-open-sections";

function readOpen(): string[] | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(OPEN_KEY) ?? "null");
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : null;
  } catch {
    return null;
  }
}

/** Secciones abiertas, recordadas en este navegador. */
export function useOpenSections(initial: string[]) {
  const [open, setOpen] = useState<string[]>(() => readOpen() ?? initial);
  function toggle(id: string) {
    setOpen((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(OPEN_KEY, JSON.stringify(next));
      } catch {
        /* sin almacenamiento: funciona igual, solo no se recuerda */
      }
      return next;
    });
  }
  return { isOpen: (id: string) => open.includes(id), toggle };
}

/** Sección plegable: cerrada, su resumen ya responde la pregunta. */
export function Section({
  id,
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-el-lg border-el border-line bg-panel shadow-el">
      <h3>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={`insights-${id}`}
          className="flex w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-panel2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent sm:px-4"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-ink">{title}</span>
            <span className="mt-0.5 block text-xs font-normal leading-snug text-mute">
              {summary}
            </span>
          </span>
          <ChevronDown
            aria-hidden
            className={cn("h-4 w-4 shrink-0 text-mute transition-transform", open && "rotate-180")}
          />
        </button>
      </h3>
      {open && (
        <div
          id={`insights-${id}`}
          className="grid gap-x-8 gap-y-6 border-t border-line px-3 py-4 sm:px-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {children}
        </div>
      )}
    </section>
  );
}

/** Silueta de carga: evita el falso "no hay tareas" mientras llega el dato. */
export function InsightsSkeleton() {
  const box = "rounded-el-lg border-el border-line bg-panel2";
  return (
    <div role="status" aria-label="Cargando insights" className="animate-pulse space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={cn(box, "h-32")} />
        ))}
      </div>
      <div className={cn(box, "h-64")} />
      {[0, 1, 2].map((i) => (
        <div key={i} className={cn(box, "h-16")} />
      ))}
    </div>
  );
}
