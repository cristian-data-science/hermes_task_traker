import { useState } from "react";

/** Abierto/cerrado de una sección plegable, recordado en este navegador. */
export function useStoredOpen(key: string, initial: boolean): [boolean, () => void] {
  const [open, setOpen] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved === null ? initial : saved === "1";
    } catch {
      return initial;
    }
  });
  function toggle() {
    const next = !open;
    setOpen(next);
    try {
      localStorage.setItem(key, next ? "1" : "0");
    } catch {
      /* sin localStorage: igual se pliega */
    }
  }
  return [open, toggle];
}
