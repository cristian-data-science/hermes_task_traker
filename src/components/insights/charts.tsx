import { useState } from "react";
import type { BarRow } from "../../lib/insights";
import { cn } from "../../lib/utils";

/**
 * Gráficos de Insights en HTML: usan los tokens del tema, el texto se puede
 * seleccionar y cada valor se lee sin pasar el mouse. El contorno interior da
 * contraste a las barras cuando el acento es muy claro (tema Brutal).
 */
const OUTLINE = "inset 0 0 0 1px color-mix(in srgb, var(--text) 45%, transparent)";

/** Bloque con título y nota dentro de una sección. */
export function Block({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <h4 className="text-sm font-semibold text-ink">{title}</h4>
      {note && <p className="mt-0.5 text-xs leading-snug text-mute">{note}</p>}
      <div className="mt-3">{children}</div>
    </div>
  );
}

export function NoData({ children = "Sin datos en este período." }: { children?: string }) {
  return <p className="py-3 text-sm text-mute">{children}</p>;
}

/** Barras horizontales con el valor escrito. `max` fija la escala (ej. 100). */
export function Bars({ rows, max }: { rows: BarRow[]; max?: number }) {
  const top = max ?? Math.max(...rows.map((r) => r.value), 0);
  // Un cero con texto propio es un dato (ciclo de 0 días); un conteo en cero, no.
  const blank = rows.every((r) => r.value === 0 && r.text === undefined);
  if (rows.length === 0 || (blank && max === undefined)) return <NoData />;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="min-w-0 break-words text-mute">{r.label}</span>
            <span className="shrink-0 font-semibold tabular-nums text-ink">
              {r.text ?? r.value}
            </span>
          </div>
          <div className="mt-1 h-2 rounded-r bg-panel2" aria-hidden>
            {r.value > 0 && top > 0 && (
              <div
                className="h-full min-w-[3px] rounded-r bg-accent"
                style={{ width: `${(r.value / top) * 100}%`, boxShadow: OUTLINE }}
              />
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

interface Series {
  name: string;
  /** Contorno sin relleno: se distingue por forma, no solo por color. */
  hollow?: boolean;
}

/**
 * Columnas por semana. Al pasar el mouse, tocar o usar el teclado, la línea de
 * lectura muestra los valores de esa semana; si no, los de la última.
 */
export function WeeklyColumns({
  weeks,
  series,
  height = 160,
}: {
  weeks: { label: string; values: number[] }[];
  series: Series[];
  height?: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const top = Math.max(...weeks.flatMap((w) => w.values), 0);
  if (top === 0) return <NoData />;
  const index = active !== null && active < weeks.length ? active : weeks.length - 1;
  const shown = weeks[index];
  // Con muchas semanas se rotula una de cada tantas, contando desde la última.
  const step = Math.ceil(weeks.length / 6);

  return (
    <div onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span className="text-mute">Semana del {shown.label}</span>
        {series.map((s, i) => (
          <span key={s.name} className="inline-flex items-center gap-1.5 text-mute">
            <span
              aria-hidden
              className={cn("h-2.5 w-2.5 rounded-sm", !s.hollow && "bg-accent")}
              style={{ boxShadow: s.hollow ? "inset 0 0 0 1.5px var(--muted)" : OUTLINE }}
            />
            {s.name}
            <b className="font-semibold tabular-nums text-ink">{shown.values[i]}</b>
          </span>
        ))}
      </div>
      <div className="mt-3 flex border-b border-line2" style={{ height }}>
        {weeks.map((w, i) => (
          <button
            key={w.label}
            type="button"
            onPointerEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onClick={() => setActive(i)}
            aria-label={`Semana del ${w.label}: ${series
              .map((s, k) => `${w.values[k]} ${s.name.toLowerCase()}`)
              .join(", ")}`}
            className={cn(
              "flex h-full min-w-0 flex-1 items-end justify-center gap-0.5 px-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent",
              i === active && "bg-panel2",
            )}
          >
            {w.values.map((v, k) => (
              <span
                key={series[k].name}
                className={cn(
                  "w-full max-w-[18px] rounded-t",
                  !series[k].hollow && "bg-accent",
                )}
                style={{
                  height: `${(v / top) * 100}%`,
                  boxShadow: series[k].hollow ? "inset 0 0 0 1.5px var(--muted)" : OUTLINE,
                }}
              />
            ))}
          </button>
        ))}
      </div>
      <div className="flex pt-1.5 text-[11px] text-mute" aria-hidden>
        {weeks.map((w, i) => (
          <span key={w.label} className="flex min-w-0 flex-1 justify-center whitespace-nowrap">
            {(weeks.length - 1 - i) % step === 0 ? w.label : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
