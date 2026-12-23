import { CalendarDays, CalendarX2 } from "lucide-react";
import { describeDue } from "../lib/dates";
import { cn } from "../lib/utils";

/** Fecha de entrega legible; en rojo si venció y destacada si es hoy o mañana. */
export function DueLabel({
  date,
  done = false,
  className,
}: {
  date: string | undefined;
  /** Completada: una fecha pasada ya no es una alerta. */
  done?: boolean;
  className?: string;
}) {
  const due = describeDue(date);
  if (!due) return null;
  const overdue = !done && due.days !== null && due.days < 0;
  const soon = !done && (due.days === 0 || due.days === 1);
  const Icon = overdue ? CalendarX2 : CalendarDays;
  return (
    <span
      title={`${overdue ? "Venció" : "Entrega"}: ${date}`}
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap",
        overdue && "font-semibold text-danger",
        soon && "font-semibold text-ink",
        className,
      )}
    >
      <Icon className="h-3 w-3 shrink-0" />
      {overdue && <span className="sr-only">Venció </span>}
      {due.label}
    </span>
  );
}
