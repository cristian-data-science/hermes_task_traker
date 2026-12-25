/**
 * Vista Insights: el análisis global del trabajo.
 *
 * Se lee de arriba hacia abajo: cuatro indicadores comparados con el período
 * anterior, el flujo semanal, y el detalle en secciones plegables cuyo resumen
 * se lee sin abrirlas.
 *
 * Una sola query (`insights.dataset`) trae el período y el anterior; el cálculo
 * vive en `lib/insights.ts`, en hora local. Las métricas de camino (tiempo por
 * estado, reabiertas) dependen de la bitácora: las tareas anteriores a ella no
 * aparecen ahí, y la nota lo dice.
 */
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "~/convex/_generated/api";
import { useAuth } from "../hooks/useAuth";
import { ausenciasSolapadas, rangoAusenciaLegible } from "../lib/ausencias";
import { AREA_META } from "../lib/constants";
import {
  computeInsights,
  hasPreviousPeriod,
  headline,
  MAX_WEEKS,
  num,
  rangeFor,
  visibleAreas,
  type AreaFilter,
  type Dataset,
  type Insights,
  type Period,
  type Range,
} from "../lib/insights";
import { cn } from "../lib/utils";
import { Bars, Block, NoData, WeeklyColumns } from "./insights/charts";
import { InsightsSkeleton, Kpi, Section, useOpenSections } from "./insights/panels";

const PERIODS: { id: Period; label: string }[] = [
  { id: "30", label: "30 días" },
  { id: "90", label: "90 días" },
  { id: "all", label: "Todo" },
];

const NO_AUSENCIAS: never[] = [];
const orDash = (n: number | null, unit = "") => (n === null ? "—" : `${num(n)}${unit}`);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function InsightsView() {
  const { token } = useAuth();
  const [period, setPeriod] = useState<Period>("30");
  const [areaFilter, setAreaFilter] = useState<AreaFilter>("all");

  // Ocultar un área la saca también de aquí: del filtro y de las métricas
  // (el backend la excluye del dataset).
  const clickupState = useQuery(
    api.settings.getClickupState,
    token ? { sessionToken: token } : "skip",
  );
  const areas = useMemo(
    () => visibleAreas(new Set<string>(clickupState?.hiddenAreas ?? [])),
    [clickupState?.hiddenAreas],
  );
  // Si el área elegida termina oculta, la vista cae a "Todas".
  const area: AreaFilter =
    areaFilter !== "all" && areas.includes(areaFilter) ? areaFilter : "all";

  const range = rangeFor(period);
  const fresh = useQuery(
    api.insights.dataset,
    token
      ? { sessionToken: token, from: range.prevFrom ?? range.from, to: range.to, area }
      : "skip",
  );

  // Al cambiar de filtro se conserva lo anterior, atenuado, hasta que llega lo
  // nuevo. Va con SU rango: nunca se mezclan datos de un período con otro.
  const [last, setLast] = useState<{ data: Dataset; range: Range } | null>(null);
  useEffect(() => {
    if (fresh) setLast({ data: fresh, range: { from: range.from, to: range.to, prevFrom: range.prevFrom } });
  }, [fresh, range.from, range.to, range.prevFrom]);
  const shown = fresh ? { data: fresh, range } : last;

  const ausencias =
    useQuery(api.settings.listarAusencias, token ? { sessionToken: token } : "skip") ??
    NO_AUSENCIAS;
  const ausenciasRango =
    area === "all" || area === "patagonia"
      ? ausenciasSolapadas(ausencias, range.from, range.to)
      : NO_AUSENCIAS;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <h2 className="mr-auto font-display text-lg font-bold text-ink">Insights</h2>
        <Segmented label="Período" options={PERIODS} value={period} onChange={setPeriod} />
        <Segmented
          label="Área"
          options={[
            { id: "all" as AreaFilter, label: "Todas" },
            ...areas.map((a) => ({ id: a as AreaFilter, label: AREA_META[a].label })),
          ]}
          value={area}
          onChange={setAreaFilter}
        />
      </header>

      {ausenciasRango.map((p) => (
        <p
          key={p.desde}
          className="rounded-el border-el border-line bg-panel2 px-3 py-2 text-xs text-ink"
        >
          <b className="font-semibold">
            Período de ausencia{p.etiqueta ? ` (${p.etiqueta})` : ""}:
          </b>{" "}
          {rangoAusenciaLegible(p)}. Los números incluyen esos días sin actividad.
        </p>
      ))}

      {!shown ? (
        <InsightsSkeleton />
      ) : shown.data.tasks.length === 0 && shown.data.imprevistos.length === 0 ? (
        <p className="rounded-el-lg border-el border-dashed border-line px-4 py-10 text-center text-sm text-mute">
          Todavía no hay tareas para analizar{area === "all" ? "" : " en esta área"}.
        </p>
      ) : (
        <div
          aria-busy={!fresh}
          className={cn("space-y-4 transition-opacity", !fresh && "opacity-50")}
        >
          <Content data={shown.data} range={shown.range} byArea={area !== "all"} />
        </div>
      )}
    </div>
  );
}

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex max-w-full overflow-x-auto rounded-el border-el border-line bg-panel2 p-0.5"
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "whitespace-nowrap rounded-el px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent",
            value === o.id ? "bg-panel text-ink shadow-el" : "text-mute hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Content({
  data,
  range,
  byArea,
}: {
  data: Dataset;
  range: Range;
  /** Hay un área elegida (los imprevistos no tienen área: siempre son todos). */
  byArea: boolean;
}) {
  const { from, to, prevFrom } = range;
  const m = useMemo(() => computeInsights(data, from, to), [data, from, to]);
  const before = useMemo(
    () =>
      prevFrom !== null && hasPreviousPeriod(data, prevFrom)
        ? headline(data, prevFrom, from)
        : null,
    [data, prevFrom, from],
  );
  const days = prevFrom === null ? 0 : Math.round((to - from) / 86_400_000);

  return (
    <>
      <div>
        <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          <Kpi
            label="Tareas completadas"
            value={String(m.completadas.length)}
            hint={plural(m.creadas, "creada", "creadas")}
            now={m.completadas.length}
            before={before?.completadas.length}
            better="up"
          />
          <Kpi
            label="Ciclo"
            value={orDash(m.cycle, " d")}
            hint="mediana de creada a completada"
            now={m.cycle}
            before={before?.cycle}
            format={(n) => `${num(n)} d`}
            better="down"
          />
          <Kpi
            label="A tiempo"
            value={orDash(m.onTimePct, "\u00a0%")}
            hint={
              m.withDue === 0
                ? "ninguna completada tenía fecha"
                : `${m.onTime} de ${m.withDue} con fecha de entrega`
            }
            now={m.onTimePct}
            before={before?.onTimePct}
            format={(n) => plural(n, "punto", "puntos")}
            better="up"
          />
          <Kpi
            label={byArea ? "Imprevistos (todas las áreas)" : "Imprevistos"}
            value={String(m.imprevistos.length)}
            hint={
              m.sameDayPct === null
                ? "ninguno en el período"
                : `${m.sameDayPct}\u00a0% resueltos el mismo día`
            }
            now={m.imprevistos.length}
            before={before?.imprevistos.length}
            better="down"
          />
        </div>
        {prevFrom !== null && (
          <p className="mt-2 text-xs text-mute">
            {before
              ? `Comparado con los ${days} días anteriores.`
              : `Sin comparación: la historia no cubre los ${days} días anteriores.`}
          </p>
        )}
      </div>

      <section className="rounded-el-lg border-el border-line bg-panel p-3 shadow-el sm:p-4">
        <Block
          title="Flujo semanal"
          note={
            prevFrom === null
              ? `Creadas y completadas por semana, últimas ${MAX_WEEKS} semanas como máximo.`
              : "Creadas y completadas por semana. La primera puede estar incompleta."
          }
        >
          <WeeklyColumns
            weeks={m.flujo.map((w) => ({ label: w.label, values: [w.creadas, w.completadas] }))}
            series={[{ name: "Creadas", hollow: true }, { name: "Completadas" }]}
          />
        </Block>
      </section>

      <Details m={m} />
    </>
  );
}

/** Primera fila de una lista como "Patagonia 62 %", para los resúmenes. */
const lead = (rows: { label: string; value: number }[], total: number) =>
  rows[0] && total > 0 ? `${rows[0].label} ${Math.round((rows[0].value / total) * 100)}\u00a0%` : null;

const join = (parts: (string | null | false)[], fallback: string) =>
  parts.filter(Boolean).join(" · ") || fallback;

function Details({ m }: { m: Insights }) {
  const { isOpen, toggle } = useOpenSections(["tiempos"]);
  const section = (id: string) => ({ id, open: isOpen(id), onToggle: () => toggle(id) });
  const done = m.completadas.length;
  const noisiest = m.porDia.reduce((a, b) => (b.value > a.value ? b : a));
  const { ruido, agente, clickup } = m;
  const old = m.backlog[2].value;

  return (
    <div className="space-y-2">
      <Section
        {...section("tiempos")}
        title="Tiempos"
        summary={join(
          [
            m.porEstado[0] && `Donde más espera: ${m.porEstado[0].label} (${m.porEstado[0].text})`,
            m.ciclo.porArea.length > 1 &&
              `ciclo más largo: ${m.ciclo.porArea[0].label} (${m.ciclo.porArea[0].text})`,
          ],
          "Sin tareas completadas en el período",
        )}
      >
        <Block title="Dónde se detiene el trabajo" note="Promedio de días por estado, dentro del período.">
          <Bars rows={m.porEstado} />
        </Block>
        <Block title="Ciclo por área" note="Mediana de días de creada a completada.">
          <Bars rows={m.ciclo.porArea} />
        </Block>
        <Block title="Ciclo por tipo" note="Mediana de días de creada a completada.">
          <Bars rows={m.ciclo.porTipo} />
        </Block>
      </Section>

      <Section
        {...section("reparto")}
        title="En qué se fue el trabajo"
        summary={join(
          [lead(m.porArea, done), lead(m.porTipo, done), lead(m.porQuien, done)],
          "Sin tareas completadas en el período",
        )}
      >
        <Block title="Por área" note="Completadas del período.">
          <Bars rows={m.porArea} />
        </Block>
        <Block title="Por tipo" note="Completadas del período.">
          <Bars rows={m.porTipo} />
        </Block>
        <Block title="Quién las cerró" note="Completadas del período.">
          <Bars rows={m.porQuien} />
        </Block>
        {m.porProyecto.length > 0 && (
          <Block title="Por proyecto de ClickUp" note="Hasta 8 proyectos, solo tareas de ClickUp.">
            <Bars rows={m.porProyecto} />
          </Block>
        )}
      </Section>

      <Section
        {...section("imprevistos")}
        title="Imprevistos y plan del día"
        summary={join(
          [
            m.plan.pct !== null && `${m.plan.done} de ${m.plan.total} planeadas completadas`,
            noisiest.value > 0 && `más imprevistos: ${noisiest.label.toLowerCase()}`,
          ],
          "Sin imprevistos ni plan en el período",
        )}
      >
        <Block title="Por día de la semana" note="Cuándo surgen los imprevistos.">
          <Bars rows={m.porDia} />
        </Block>
        <Block title="Por semana" note="Si el ruido está bajando.">
          <WeeklyColumns
            weeks={m.impSemanal.map((w) => ({ label: w.label, values: [w.value] }))}
            series={[{ name: "Imprevistos" }]}
            height={120}
          />
        </Block>
        <Block
          title="Cuánto cuesta el ruido"
          note="Promedio de lo planeado que se completó, según los imprevistos del día."
        >
          {ruido.calmPct === null && ruido.noisyPct === null ? (
            <NoData>Sin tareas planeadas en este período.</NoData>
          ) : (
            <>
              <Bars
                max={100}
                rows={[
                  {
                    label: `Hasta 2 imprevistos (${plural(ruido.calmDays, "día", "días")})`,
                    value: ruido.calmPct ?? 0,
                    text: orDash(ruido.calmPct, "\u00a0%"),
                  },
                  {
                    label: `3 o más (${plural(ruido.noisyDays, "día", "días")})`,
                    value: ruido.noisyPct ?? 0,
                    text: orDash(ruido.noisyPct, "\u00a0%"),
                  },
                ]}
              />
              <p className="mt-3 text-xs leading-snug text-mute">
                {ruido.calmPct === null || ruido.noisyPct === null
                  ? "Todavía no hay días de ambos tipos para comparar."
                  : ruido.noisyPct < ruido.calmPct
                    ? "En los días con más imprevistos completas menos de lo planeado."
                    : "Los días con más imprevistos no están reduciendo lo que completas."}
              </p>
            </>
          )}
        </Block>
      </Section>

      <Section
        {...section("agente")}
        title="Trabajo de los agentes"
        summary={
          agente.corridas === 0
            ? "Sin corridas terminadas en el período"
            : join(
                [
                  agente.pctCerradas !== null &&
                    `${agente.pctCerradas}\u00a0% de lo completado lo cerró un agente`,
                  `${num(agente.horas)} h`,
                  agente.exitoPct !== null && `${agente.exitoPct}\u00a0% sin error`,
                ],
                "",
              )
        }
      >
        <Block title="Resultado" note="Corridas terminadas de ZCode y Claude Code.">
          <Facts
            rows={[
              ["Completadas cerradas por un agente", orDash(agente.pctCerradas, "\u00a0%")],
              ["Corridas terminadas", String(agente.corridas)],
              ["Terminaron sin error", orDash(agente.exitoPct, "\u00a0%")],
              ["Tiempo de trabajo, sin esperas por ti", `${num(agente.horas)} h`],
            ]}
          />
        </Block>
        <Block title="Por modelo" note="Corridas y duración promedio.">
          <Bars rows={agente.modelos} />
        </Block>
      </Section>

      <Section
        {...section("backlog")}
        title="Estado del tablero hoy"
        summary={join(
          [
            plural(m.vivas, "tarea abierta", "tareas abiertas"),
            old > 0 && `${old} con más de 30 días`,
            clickup.pct !== null && `${clickup.pct}\u00a0% de Patagonia sincronizada`,
          ],
          "",
        )}
      >
        <Block title="Antigüedad de lo abierto" note="Desde que se creó cada tarea.">
          <Bars rows={m.backlog} />
          <p className="mt-3 text-xs text-mute">
            {m.reabiertas === 0
              ? "Sin reaperturas en el período."
              : `${plural(m.reabiertas, "reapertura", "reaperturas")} en el período.`}
          </p>
        </Block>
        {clickup.total > 0 && (
          <Block title="Patagonia en ClickUp" note="Todas las tareas, abiertas y completadas.">
            <Bars rows={clickup.filas} />
          </Block>
        )}
      </Section>
    </div>
  );
}

function Facts({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="divide-y divide-line text-xs">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-baseline justify-between gap-3 py-2 first:pt-0">
          <dt className="text-mute">{k}</dt>
          <dd className="shrink-0 font-semibold tabular-nums text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
