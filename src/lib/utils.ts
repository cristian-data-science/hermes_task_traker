import { type ClassValue, clsx } from "clsx";
import { differenceInCalendarDays } from "date-fns";
import { extendTailwindMerge } from "tailwind-merge";
import { ANDROID_TWA } from "./platform";

// Los tamaños propios (`border-el`, `rounded-el`, `shadow-el`) hay que
// declararlos: sin esto, `border-el border-line` se leía como dos colores en
// conflicto y el ancho se descartaba, dejando el elemento sin borde.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "border-w": [{ border: ["el"] }],
      rounded: [{ rounded: ["el", "el-lg"] }],
      shadow: [{ shadow: ["el", "el-lg"] }],
    },
  },
});

/** Combina clases de Tailwind resolviendo conflictos. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Formatea un timestamp (ms) a fecha legible en español. */
export function formatDate(ms?: number | null): string {
  if (!ms) return "";
  try {
    return new Date(ms).toLocaleDateString("es-CL", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

/** Formatea un timestamp (ms) relativo (ej. "hace 3 días"). */
export function formatRelative(ms?: number | null): string {
  if (!ms) return "";
  // Días de calendario: 40 horas atrás puede ser anteayer, no "ayer".
  const days = differenceInCalendarDays(Date.now(), ms);
  if (days <= 0) return "hoy";
  if (days === 1) return "ayer";
  if (days < 7) return `hace ${days} días`;
  if (days < 30) return `hace ${Math.floor(days / 7)} sem`;
  return formatDate(ms);
}

/**
 * Tiempo transcurrido con granularidad fina (para actividad en vivo):
 * "ahora" · "hace 20 s" · "hace 5 min" · "hace 2 h" · formatRelative.
 */
export function formatAgo(ms?: number | null): string {
  if (!ms) return "";
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 15) return "ahora";
  if (s < 90) return `hace ${s} s`;
  const m = Math.round(s / 60);
  if (m < 90) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 36) return `hace ${h} h`;
  return formatRelative(ms);
}

/** CSS variable con el color tonal de un estado (depende del tema activo). */
export function statusTone(status: string): string {
  return `var(--status-${status}, var(--muted))`;
}

/**
 * ¿Es una súper urgente VIVA? La capa de visualización (siempre visible +
 * anclada primera + borde RGB) solo aplica mientras la tarea está activa:
 * al completarla descansa como cualquier otra.
 *
 * Es EXCLUSIVA de la versión web: dentro del APK Android (TWA) la tarea se
 * comporta como una más — sin bypass de filtros, sin anclado y sin borde.
 * El dato `superUrgent` igualmente viaja en el modelo, así que una tarea
 * marcada en la web conserva su marca al editarse desde el APK.
 */
export const SUPER_URGENT_ENABLED = !ANDROID_TWA;

export function isSuperUrgent(t: {
  superUrgent?: boolean;
  status: string;
}): boolean {
  return SUPER_URGENT_ENABLED && t.superUrgent === true && t.status !== "completado";
}

/**
 * La capa agente (delegación a ZCode: selector de tipo/carpeta/autonomía,
 * chips de estado, panel de corridas y vista Agente) es EXCLUSIVA de la web,
 * igual que la súper urgente. El APK no se toca por ahora: los campos del
 * modelo viajan igual, así que una tarea delegada desde la web se edita sin
 * perder su delegación desde donde sea.
 */
export const AGENT_UI_ENABLED = !ANDROID_TWA;

/**
 * Nombre del deployment Convex de esta app (p. ej. "adept-lyrebird-492").
 * Viaja como `cx` en los enlaces hermesagent:// para que el selector de
 * carpetas y el chat del PC hablen con el MISMO deployment que la app.
 */
export function convexDeploymentName(): string {
  const url = String(import.meta.env.VITE_CONVEX_URL ?? "");
  return url.match(/^https?:\/\/([a-z0-9-]+)\./i)?.[1] ?? "";
}
/** Sufijo `&cx=<deployment>` para los enlaces hermesagent:// que usan Convex. */
export function deploymentParam(): string {
  const name = convexDeploymentName();
  return name ? `&cx=${encodeURIComponent(name)}` : "";
}

/**
 * Label legible del modelo de una delegación, por agente:
 *  - Claude: id interno "claude/sonnet-5-high" → "Sonnet 5 High".
 *  - ZCode: "builtin:zai-coding-plan/GLM-5.3" → "GLM-5.3".
 * Vacío/complicado → "" (el llamador decide qué mostrar).
 */
export function agentModelLabel(model: string | undefined): string {
  if (!model) return "";
  const m = model.match(/^claude\/(sonnet|opus|haiku)(?:-([\d.]+))?(?:-(low|medium|high|xhigh|max))?$/i);
  if (m) {
    const [, alias, ver, effort] = m;
    const parts = [
      `${alias[0].toUpperCase()}${alias.slice(1)}`,
      ver,
      effort ? `${effort[0].toUpperCase()}${effort.slice(1)}` : "",
    ].filter(Boolean);
    return parts.join(" ");
  }
  if (model.startsWith("claude/")) return model.slice("claude/".length);
  return model.split("/").pop() ?? "";
}

/** Esfuerzos que ofrece el picker de Claude (el CLI acepta más: low/xhigh/max). */
export const CLAUDE_EFFORTS = ["medium", "high"] as const;
export const CLAUDE_EFFORT_LABEL: Record<string, string> = {
  low: "Bajo",
  medium: "Medio",
  high: "Alto",
  xhigh: "Muy alto",
  max: "Máximo",
};

/**
 * Id Claude → { base, effort }: "claude/opus-5.5-medium" →
 * { base: "claude/opus-5.5", effort: "medium" }. Ids viejos o custom quedan
 * enteros en base (effort "").
 */
export function splitClaudeModel(model: string): { base: string; effort: string } {
  const m = model.match(/^(claude\/(?:sonnet|opus|haiku)(?:-[\d.]+)?)-(low|medium|high|xhigh|max)$/i);
  return m ? { base: m[1], effort: m[2].toLowerCase() } : { base: model, effort: "" };
}

/** Inverso de splitClaudeModel (sin base = default de la cuenta, sin sufijo). */
export function composeClaudeModel(base: string, effort: string): string {
  if (!base) return "";
  return /^claude\/(sonnet|opus|haiku)(-[\d.]+)?$/i.test(base) && effort ? `${base}-${effort}` : base;
}

/** "enterprise" → "Enterprise" (ids del registro de cuentas del puente). */
export function claudeAccountLabel(id: string | undefined): string {
  if (!id) return "";
  return `${id[0].toUpperCase()}${id.slice(1)}`;
}

/** Esfuerzo elegido para una corrida Claude ("high", "max", …) o "" si no aplica. */
export function agentModelEffort(model: string | undefined): string {
  if (!model) return "";
  const m = model.match(/^claude\/(?:sonnet|opus|haiku)(?:-[\d.]+)?-(low|medium|high|xhigh|max)$/i);
  return m ? m[1].toLowerCase() : "";
}
