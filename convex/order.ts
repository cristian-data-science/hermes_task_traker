import type { MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";

/**
 * Orden de las tarjetas dentro de una columna.
 *
 * `order` solo sirve para comparar: puede ser negativo o fraccionario. Mover o
 * insertar escribe UNA fila, no la columna completa. Así se gasta menos y no
 * se altera el `updatedAt` de tareas que nadie tocó.
 */

/** `order` para entrar arriba de una columna. Lee una sola fila. */
export async function topOrder(
  ctx: MutationCtx,
  status: Doc<"tasks">["status"],
): Promise<number> {
  const first = await ctx.db
    .query("tasks")
    .withIndex("by_status", (q) => q.eq("status", status))
    .order("asc")
    .first();
  return first ? first.order - 1 : 0;
}

/**
 * `order` para que `id` quede en la posición `index` de la columna, contando
 * sin ella. Si entre las vecinas no cabe un valor (empates de datos viejos o
 * precisión agotada), renumera, y escribe solo las filas que cambian.
 */
export async function orderAt(
  ctx: MutationCtx,
  id: Id<"tasks">,
  status: Doc<"tasks">["status"],
  index: number,
): Promise<number> {
  const column = (
    await ctx.db
      .query("tasks")
      .withIndex("by_active_status", (q) =>
        q.eq("deletedAt", undefined).eq("status", status),
      )
      .collect()
  )
    .filter((t) => t._id !== id)
    .sort((a, b) => a.order - b.order || a._creationTime - b._creationTime);

  const at = Math.max(0, Math.min(Math.trunc(index), column.length));
  const prev = column[at - 1]?.order;
  const next = column[at]?.order;
  if (prev === undefined) return next === undefined ? 0 : next - 1;
  if (next === undefined) return prev + 1;
  const middle = (prev + next) / 2;
  if (prev < middle && middle < next) return middle;

  for (const [i, t] of column.entries()) {
    const order = i < at ? i : i + 1;
    if (t.order !== order) await ctx.db.patch(t._id, { order });
  }
  return at;
}
