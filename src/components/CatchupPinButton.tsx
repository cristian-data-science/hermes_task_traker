import { useState } from "react";
import { useMutation } from "convex/react";
import { Pin, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "~/convex/_generated/api";
import type { Doc } from "~/convex/_generated/dataModel";
import { useAuth } from "../hooks/useAuth";
import { shortDate, wasRecentlyCovered } from "../lib/catchup";
import { cn } from "../lib/utils";
import { showUndoToast } from "./UndoToast";

interface CatchupPinButtonProps {
  task: Doc<"tasks">;
  /** Oculto hasta el hover de la tarjeta (como el botón de completar). */
  revealOnHover?: boolean;
  /** Sin la fecha del último catch-up (la fila ya la muestra). */
  hideLast?: boolean;
}

/**
 * Pin "llevar al catch-up". Si la tarea ya estuvo en uno reciente, muestra la
 * fecha junto al pin: así se sabe antes de volver a pinearla.
 */
export function CatchupPinButton({
  task,
  revealOnHover = false,
  hideLast = false,
}: CatchupPinButtonProps) {
  const { token } = useAuth();
  const toggle = useMutation(api.tasks.toggleCatchupFlag);
  const [busy, setBusy] = useState(false);
  const flagged = !!task.catchupFlag;
  const last = task.lastCatchupAt ? shortDate(task.lastCatchupAt, true) : null;
  const showLast = !flagged && !hideLast && wasRecentlyCovered(task);
  const action = flagged ? "Quitar del catch-up" : "Llevar al catch-up";
  const label = last ? `${action} (ya estuvo el ${last})` : action;

  async function save(next: boolean, note?: string) {
    if (!token || busy) return false;
    setBusy(true);
    try {
      await toggle({ sessionToken: token, id: task._id, flagged: next, note });
      return true;
    } catch (err) {
      if (import.meta.env.DEV) console.error("[toggleCatchupFlag]", err);
      toast.error("No se pudo guardar el pin");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function onClick() {
    if (!(await save(!flagged))) return;
    if (!flagged) {
      toast.success(last ? `Al catch-up · ya estuvo el ${last}` : "Al catch-up");
    } else if (task.catchupNote) {
      // Quitar el pin borra la nota: es lo único que no se recupera con un clic.
      const note = task.catchupNote;
      showUndoToast("Quitada del catch-up", note, async () => {
        await save(true, note);
      });
    } else {
      toast.success("Quitada del catch-up");
    }
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        // La tarjeta entera abre el modal: el pin no debe abrirlo.
        e.stopPropagation();
        void onClick();
      }}
      // El contenedor sortable escucha el teclado: sin esto, Enter arrastraría.
      onKeyDown={(e) => e.stopPropagation()}
      data-no-dnd
      title={label}
      aria-label={label}
      aria-pressed={flagged}
      className={cn(
        "inline-flex h-6 min-w-6 shrink-0 items-center justify-center gap-1 rounded-full text-[11px] font-semibold transition-all",
        flagged
          ? "bg-accent text-acfg"
          : "text-faint hover:bg-panel2 hover:text-accent",
        showLast && "border-el border-line px-1.5 text-mute",
        // El pin puesto y el aviso de "ya estuvo" se ven sin pasar el mouse.
        revealOnHover && !flagged && !showLast && "reveal",
      )}
    >
      {busy ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Pin className={cn("h-3.5 w-3.5", flagged && "fill-current")} />
      )}
      {showLast && shortDate(task.lastCatchupAt!)}
    </button>
  );
}

/** Pin dentro del modal de tarea, con la nota de qué conversar. */
export function CatchupNoteField({ task }: { task: Doc<"tasks"> }) {
  const { token } = useAuth();
  const toggle = useMutation(api.tasks.toggleCatchupFlag);
  // Estado propio: el modal trabaja con una copia fija de la tarea, así que
  // leer `task.catchupFlag` dejaba el interruptor sin reaccionar al clic.
  const [flagged, setFlagged] = useState(!!task.catchupFlag);
  const [note, setNote] = useState(task.catchupNote ?? "");

  async function persist(nextFlag: boolean, nextNote: string) {
    if (!token) return;
    const before = flagged;
    setFlagged(nextFlag);
    try {
      await toggle({
        sessionToken: token,
        id: task._id,
        flagged: nextFlag,
        note: nextNote.trim() || undefined,
      });
    } catch (err) {
      setFlagged(before);
      toast.error(err instanceof Error ? err.message : "No se pudo guardar");
    }
  }

  return (
    <div
      className={cn(
        "rounded-el border-el p-3 transition-colors",
        flagged ? "border-accent/50 bg-accent/5" : "border-line bg-panel2/40",
      )}
    >
      <button
        type="button"
        aria-pressed={flagged}
        onClick={() => void persist(!flagged, note)}
        className="flex w-full items-center gap-2 text-left"
      >
        <span
          className={cn(
            "grid h-6 w-6 shrink-0 place-items-center rounded-full",
            flagged ? "bg-accent text-acfg" : "bg-panel2 text-faint",
          )}
        >
          <Pin className={cn("h-3.5 w-3.5", flagged && "fill-current")} />
        </span>
        <span className="flex-1">
          <span className="block text-sm font-semibold text-ink">
            Llevar al catch-up
          </span>
          <span className="block text-xs text-mute">
            {task.lastCatchupAt
              ? `Ya estuvo en el del ${shortDate(task.lastCatchupAt, true)}.`
              : "El pin se limpia al terminar el catch-up."}
          </span>
        </span>
      </button>

      {flagged && (
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          // Se guarda al salir del campo y no en cada tecla.
          onBlur={() => void persist(true, note)}
          placeholder="¿Qué quieres conversar de esta tarea?"
          className="input mt-2 text-sm"
        />
      )}
    </div>
  );
}
