import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "../lib/utils";

/**
 * Menú flotante anclado a su botón. Se cierra con clic fuera o Escape (y
 * devuelve el foco al botón).
 */
export function Popover({
  label,
  trigger,
  triggerClassName,
  panelClassName,
  children,
}: {
  /** Nombre accesible y tooltip del botón. */
  label: string;
  trigger: ReactNode;
  triggerClassName?: string | ((open: boolean) => string);
  panelClassName?: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  return (
    <div ref={root} className="relative shrink-0">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={label}
        title={label}
        className={
          typeof triggerClassName === "function"
            ? triggerClassName(open)
            : triggerClassName
        }
      >
        {trigger}
      </button>
      {open && (
        <div
          className={cn(
            "absolute right-0 top-full z-40 mt-1.5 w-60 animate-scale-in rounded-el-lg border-el border-line bg-panel p-1.5 shadow-el-lg",
            panelClassName,
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

/** Título de un grupo dentro del menú. */
export function PopoverLabel({ children }: { children: ReactNode }) {
  return (
    <p className="px-2 pb-1 pt-1.5 text-[11px] font-semibold text-faint">
      {children}
    </p>
  );
}

/** Fila accionable del menú. */
export function PopoverItem({
  icon,
  children,
  aside,
  active,
  danger,
  ...props
}: {
  icon?: ReactNode;
  aside?: ReactNode;
  active?: boolean;
  danger?: boolean;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-el px-2 py-2 text-left text-sm transition-colors hover:bg-panel2 disabled:opacity-60",
        active ? "bg-accent/10 font-semibold text-ink" : "text-ink",
        danger && "hover:text-danger",
      )}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {aside}
    </button>
  );
}

/** Clases de un botón de opciones de la vista (activo = tinte de acento). */
export function optionButton(active: boolean): string {
  return cn(
    "inline-flex h-7 items-center gap-1.5 rounded-el border-el px-2 text-xs font-medium transition-colors",
    active
      ? "border-accent/50 bg-accent/15 text-ink"
      : "border-line text-mute hover:bg-panel2 hover:text-ink",
  );
}
