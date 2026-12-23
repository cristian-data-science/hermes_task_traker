import { useMemo, useRef } from "react";

/**
 * Conserva la MISMA referencia de cada documento que no cambió.
 *
 * Convex entrega objetos nuevos en cada actualización de la query, aunque solo
 * haya cambiado una fila. Sin esto, `memo` no sirve de nada: mover el progreso
 * de una tarea volvía a renderizar todas las tarjetas del tablero.
 */
export function useStableDocs<T extends { _id: string }>(
  docs: T[] | undefined,
): T[] | undefined {
  const cache = useRef(new Map<string, { json: string; doc: T }>());
  return useMemo(() => {
    if (!docs) return docs;
    const next = new Map<string, { json: string; doc: T }>();
    const out = docs.map((doc) => {
      const json = JSON.stringify(doc);
      const prev = cache.current.get(doc._id);
      const entry = prev && prev.json === json ? prev : { json, doc };
      next.set(doc._id, entry);
      return entry.doc;
    });
    cache.current = next;
    return out;
  }, [docs]);
}
