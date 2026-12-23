import { useCallback, useEffect, useState } from "react";
import { AGENT_UI_ENABLED } from "../lib/utils";

export type ViewMode =
  | "kanban"
  | "list"
  | "calendar"
  | "catchup"
  | "insights"
  | "agente";

/** Fragmento de URL de cada vista (el orden define los atajos 1 a 6). */
const SLUG: Record<ViewMode, string> = {
  kanban: "tablero",
  list: "lista",
  calendar: "calendario",
  catchup: "catch-up",
  insights: "insights",
  agente: "agente",
};

export const VIEW_MODES = (Object.keys(SLUG) as ViewMode[]).filter(
  (v) => v !== "agente" || AGENT_UI_ENABLED,
);

function fromHash(): ViewMode {
  const slug = window.location.hash.slice(1);
  return VIEW_MODES.find((v) => SLUG[v] === slug) ?? "kanban";
}

/**
 * Vista activa, guardada en la URL (`/#lista`): recargar no te devuelve al
 * tablero, y atrás/adelante del navegador funcionan entre vistas.
 */
export function useView() {
  const [view, setState] = useState<ViewMode>(fromHash);
  useEffect(() => {
    const sync = () => setState(fromHash());
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const setView = useCallback((v: ViewMode) => {
    setState(v);
    window.location.hash = SLUG[v];
  }, []);
  return [view, setView] as const;
}
