import toast from "react-hot-toast";
import { CheckCircle2 } from "lucide-react";

/** Aviso con "Deshacer", con los colores del tema. */
export function showUndoToast(
  title: string,
  detail: string,
  onUndo: () => void | Promise<void>,
  duration = 5000,
) {
  toast.custom(
    (t) => (
      <div
        className="flex items-center gap-3 rounded-el px-3 py-2.5 text-sm shadow-el-lg"
        style={{
          background: "var(--surface-2)",
          border: "var(--bw) solid var(--border)",
          color: "var(--text)",
          fontFamily: "var(--font-sans)",
        }}
      >
        <CheckCircle2
          className="h-4 w-4 shrink-0"
          style={{ color: "var(--status-completado)" }}
        />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{title}</span>
          <span className="block max-w-[240px] truncate text-xs opacity-75">
            {detail}
          </span>
        </span>
        <button
          type="button"
          onClick={() => {
            toast.dismiss(t.id);
            void onUndo();
          }}
          className="rounded-md border px-2 py-1 text-xs font-semibold transition-colors hover:bg-panel2"
          style={{ borderColor: "var(--border)", color: "var(--text)" }}
        >
          Deshacer
        </button>
      </div>
    ),
    { duration, position: "top-right" },
  );
}
