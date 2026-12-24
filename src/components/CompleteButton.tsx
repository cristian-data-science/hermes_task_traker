import { useMutation } from "convex/react";
import toast from "react-hot-toast";
import { Check } from "lucide-react";
import type { Doc } from "~/convex/_generated/dataModel";
import { api } from "~/convex/_generated/api";
import { cn } from "../lib/utils";
import { useAuth } from "../hooks/useAuth";
import { showUndoToast } from "./UndoToast";

interface CompleteButtonProps {
  task: Doc<"tasks">;
  /** Mostrar el botón solo en hover (más limpio en cards). */
  revealOnHover?: boolean;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Botón rápido para marcar/desmarcar una tarea como completada.
 * - Marca → muestra un globo "Deshacer" por si fue sin querer.
 * - Desmarca → toggle silencioso.
 */
export function CompleteButton({
  task,
  revealOnHover = false,
  size = "sm",
  className,
}: CompleteButtonProps) {
  const toggleComplete = useMutation(api.tasks.toggleComplete);
  const { token } = useAuth();
  const isCompleted = task.status === "completado";

  async function handleToggle() {
    const wasCompleted = task.status === "completado";
    try {
      await toggleComplete({ id: task._id, sessionToken: token! });
    } catch (e) {
      if (import.meta.env.DEV) console.error("[toggleComplete]", e);
      toast.error("No se pudo actualizar la tarea");
      return;
    }
    // Solo al MARCAR mostramos el globo de deshacer.
    if (!wasCompleted) {
      showUndoToast("Completada", task.title, async () => {
        try {
          await toggleComplete({ id: task._id, sessionToken: token! });
          toast.success("Tarea restaurada");
        } catch (e) {
          if (import.meta.env.DEV) console.error("[toggleComplete undo]", e);
          toast.error("No se pudo deshacer");
        }
      });
    }
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void handleToggle();
      }}
      data-no-dnd
      onKeyDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      aria-label={isCompleted ? "Marcar como pendiente" : "Marcar como completada"}
      title={isCompleted ? "Desmarcar" : "Marcar completada"}
      className={cn(
        "grid shrink-0 place-items-center rounded-full border transition-all",
        size === "sm" ? "h-6 w-6" : "h-7 w-7",
        isCompleted
          ? "border-acfg bg-[var(--status-completado)] text-acfg"
          : "border-faint bg-panel text-mute hover:border-[var(--status-completado)] hover:bg-[color-mix(in_srgb,var(--status-completado)_15%,transparent)] hover:text-[var(--status-completado)]",
        // Visibilidad: siempre visible si está completada; si no, según revealOnHover.
        !isCompleted && revealOnHover && "reveal",
        className,
      )}
    >
      <Check
        className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"}
        strokeWidth={3}
      />
    </button>
  );
}
