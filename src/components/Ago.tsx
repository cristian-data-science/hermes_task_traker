import { useSyncExternalStore } from "react";
import { formatAgo } from "../lib/utils";

/** Un solo reloj para toda la app: avisa cada 20 s y se apaga sin oyentes. */
const listeners = new Set<() => void>();
let timer: number | undefined;
function subscribe(fn: () => void) {
  listeners.add(fn);
  timer ??= window.setInterval(() => listeners.forEach((l) => l()), 20_000);
  return () => {
    listeners.delete(fn);
    if (listeners.size === 0) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
}

/** "hace 5 min" que avanza solo, aunque la tarjeta no se vuelva a renderizar. */
export function Ago({ ms }: { ms: number }) {
  return <>{useSyncExternalStore(subscribe, () => formatAgo(ms))}</>;
}
