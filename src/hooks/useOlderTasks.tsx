import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { startOfDay, subDays } from "date-fns";

/** Días de completadas que la app carga siempre. */
export const RECENT_DONE_DAYS = 30;

/** Corte de "recientes" (medianoche local). Se fija al abrir la app. */
export function recentSince(): number {
  return startOfDay(subDays(new Date(), RECENT_DONE_DAYS)).getTime();
}

type State = "none" | "available" | "loading" | "loaded";

interface OlderTasks {
  /**
   * Completadas anteriores al corte: `none` no hay, `available` hay y no se han
   * pedido, `loading` / `loaded` según la consulta.
   */
  state: State;
  /** Las carga hasta que se cambie de vista. */
  request: () => void;
  /** Una pieza de la pantalla declara que las necesita mientras `on`. */
  need: (key: string, on: boolean) => void;
}

const Context = createContext<OlderTasks>({
  state: "none",
  request: () => {},
  need: () => {},
});

const MANUAL = "manual";

/** Quién necesita las anteriores ahora mismo. `scope` reinicia el pedido manual. */
export function useOlderNeeds(scope: string) {
  const [needs, setNeeds] = useState<ReadonlySet<string>>(new Set());
  const need = useCallback((key: string, on: boolean) => {
    setNeeds((prev) => {
      if (prev.has(key) === on) return prev;
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);
  const request = useCallback(() => need(MANUAL, true), [need]);
  useEffect(() => () => need(MANUAL, false), [scope, need]);
  return { needed: needs.size > 0, need, request };
}

export function OlderTasksProvider({
  state,
  request,
  need,
  children,
}: OlderTasks & { children: ReactNode }) {
  const value = useMemo(() => ({ state, request, need }), [state, request, need]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useOlderTasks(): OlderTasks {
  return useContext(Context);
}

/** Pide las anteriores mientras `active` sea verdadero. */
export function useNeedOlder(active: boolean) {
  const { need } = useContext(Context);
  const key = useId();
  useEffect(() => {
    if (!active) return;
    need(key, true);
    return () => need(key, false);
  }, [active, key, need]);
}

/** Botón (o aviso de carga) para traer las completadas anteriores al corte. */
export function OlderTasksButton({
  className,
  onRequest,
}: {
  className?: string;
  onRequest?: () => void;
}) {
  const { state, request } = useContext(Context);
  if (state !== "available" && state !== "loading") return null;
  return (
    <button
      onClick={() => {
        onRequest?.();
        request();
      }}
      disabled={state === "loading"}
      className={className}
    >
      {state === "loading"
        ? "Cargando anteriores…"
        : `Ver anteriores a ${RECENT_DONE_DAYS} días`}
    </button>
  );
}
