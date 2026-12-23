import { useEffect, useRef } from "react";

/** ¿El foco está en un lugar donde se escribe? Ahí los atajos no aplican. */
function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el?.closest?.("input, textarea, select, [contenteditable='true']");
}

/**
 * Atajos de una tecla. Se ignoran mientras se escribe, con modificadores
 * (Ctrl/Alt/Meta) y cuando `enabled` es false (hay un modal abierto).
 */
export function useShortcuts(
  handler: (key: string) => boolean,
  enabled: boolean,
) {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.defaultPrevented || isTyping(e.target)) return;
      if (latest.current(e.key.toLowerCase())) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}
