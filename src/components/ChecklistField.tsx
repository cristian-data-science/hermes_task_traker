import { useRef, type ClipboardEvent } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { SubtaskItem, type ChecklistItem } from "./SubtaskItem";

/** Una lista pegada trae viñetas, casillas o números que no son parte del texto. */
const BULLET = /^\s*(?:[-*•–]\s+)?(?:\[[ xX]?\]\s*)?(?:\d{1,2}[.)]\s+)?/;

export function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(BULLET, "").trim())
    .filter(Boolean);
}

/**
 * Checklist de la tarea: lista reordenable y un campo para seguir agregando.
 * No sabe si los ítems ya están guardados (edición) o son un borrador (tarea
 * nueva); quien lo usa decide qué hacer con cada cambio.
 */
export function ChecklistField({
  items,
  draft,
  onDraftChange,
  onAdd,
  onToggle,
  onRemove,
  onMove,
}: {
  items: ChecklistItem[];
  /** Texto del campo, controlado: al guardar se incluye aunque falte el Enter. */
  draft: string;
  onDraftChange: (text: string) => void;
  onAdd: (titles: string[]) => void;
  /** Sin esto no hay casilla (los ítems aún no existen). */
  onToggle?: (id: ChecklistItem["_id"]) => void;
  onRemove: (id: ChecklistItem["_id"]) => void;
  onMove: (from: number, to: number) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  // Activación por distancia: no interfiere con el clic en la casilla.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function submit() {
    const title = draft.trim();
    if (!title) return;
    onDraftChange("");
    onAdd([title]);
    input.current?.focus();
  }

  function onPaste(e: ClipboardEvent<HTMLInputElement>) {
    const lines = splitLines(e.clipboardData.getData("text"));
    if (lines.length < 2) return;
    e.preventDefault();
    onAdd(lines);
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = items.findIndex((s) => s._id === active.id);
    const to = items.findIndex((s) => s._id === over.id);
    if (from >= 0 && to >= 0) onMove(from, to);
  }

  return (
    <div className="space-y-1.5">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext
          items={items.map((s) => s._id)}
          strategy={verticalListSortingStrategy}
        >
          {items.map((s) => (
            <SubtaskItem key={s._id} subtask={s} onToggle={onToggle} onRemove={onRemove} />
          ))}
        </SortableContext>
      </DndContext>
      <div className="flex gap-1.5">
        <input
          ref={input}
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onPaste={onPaste}
          onKeyDown={(e) => {
            // Ctrl/Cmd+Enter guarda la tarea: lo maneja el modal.
            if (e.key !== "Enter" || e.ctrlKey || e.metaKey) return;
            e.preventDefault();
            submit();
          }}
          placeholder="Agrega un paso y Enter, o pega una lista"
          aria-label="Nuevo paso del checklist"
          className="input flex-1 py-1.5"
        />
        <button
          type="button"
          onClick={submit}
          disabled={!draft.trim()}
          className="btn-secondary px-2.5"
          aria-label="Agregar paso"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
