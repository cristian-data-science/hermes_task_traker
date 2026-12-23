import { Loader2 } from "lucide-react";
import type { ViewMode } from "../hooks/useView";

/** Espera de una vista que se está descargando. */
export function ViewFallback() {
  return (
    <div role="status" className="grid min-h-[50vh] place-items-center">
      <Loader2 className="h-6 w-6 animate-spin text-accent" />
      <span className="sr-only">Cargando…</span>
    </div>
  );
}

/**
 * Silueta mientras llegan las tareas. Antes se mostraba "Aún no hay tareas"
 * durante la carga: un vacío falso, justo al abrir la app.
 */
export function TasksSkeleton({ view }: { view: ViewMode }) {
  return (
    <div role="status" aria-label="Cargando tareas" className="animate-pulse">
      {view === "kanban" ? (
        <div className="flex gap-3 overflow-hidden">
          {[3, 2, 4, 1, 2].map((n, col) => (
            <div key={col} className="w-[82vw] shrink-0 space-y-2 sm:w-72">
              <div className="mb-3 h-5 w-28 rounded-el bg-panel2" />
              {Array.from({ length: n }, (_, i) => (
                <div key={i} className="card h-24" />
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className="mx-auto max-w-[1400px] space-y-2">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="card h-12" />
          ))}
        </div>
      )}
    </div>
  );
}
