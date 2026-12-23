#!/usr/bin/env node
/**
 * Registra los hooks del puente en el config GLOBAL de ZCode
 * (~/.zcode/cli/config.json) y de Claude Code (settings.json de CADA cuenta:
 * ~/.claude y ~/.claude-personal, ver claude-accounts.mjs) — con backup
 * previo e idempotente.
 *
 * Por qué global: el agente corre en OTRAS carpetas (C:\mcp_servers\<Reporte>,
 * repos de git_provisorio), no en este repo; un hook de workspace no lo cubriría.
 * Los scripts son no-op salvo que exista ZCODE_TASK_ID en el env (solo corridas
 * despachadas por el puente), así que las sesiones normales no se tocan.
 * Si no existe el config de ZCode se omite con un aviso y se sigue con Claude.
 *
 * Uso: node agent-bridge/register-hooks.mjs [--remove]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ZCODE_CONFIG } from "./config.mjs";
import { CLAUDE_ACCOUNTS } from "./claude-accounts.mjs";

const BRIDGE_DIR = path.dirname(fileURLToPath(import.meta.url));
const STOP_HOOK = path.join(BRIDGE_DIR, "hooks", "stop-hook.mjs");
const SESSION_HOOK = path.join(BRIDGE_DIR, "hooks", "session-hook.mjs");

/**
 * OJO: el config de ZCode se parsea con schema ESTRICTO — una clave custom
 * (tipo un tag __bridge) invalida TODO el archivo y zcode lo trata como
 * inexistente ("Model config is missing"). Por eso las entradas se marcan
 * por la ruta del comando (contiene agent-bridge), nunca con claves extra.
 */
// Windows no distingue mayúsculas en las rutas, y la carpeta desde la que se
// lanza el script puede estar escrita de otra forma (c:\users vs C:\Users).
const foldCase = (s) => (process.platform === "win32" ? s.toLowerCase() : s);

function isBridgeEntry(group) {
  // Se compara contra el comando YA parseado de cada hook. Antes se comparaba
  // contra JSON.stringify(group), que escapa las barras ("\" → "\\"), así que en
  // Windows la ruta nunca coincidía: limpiar no borraba nada y cada corrida
  // sumaba una copia (llegaron a 3 en ZCode y 2 en Claude).
  try {
    return (group?.hooks ?? []).some(
      (h) =>
        typeof h?.command === "string" &&
        foldCase(h.command).includes(foldCase(BRIDGE_DIR)),
    );
  } catch {
    return false;
  }
}

function commandFor(script) {
  // Comillas dobles: la ruta del repo puede tener espacios.
  return `node "${script}"`;
}

function hookEntry(script, timeoutSec) {
  return { hooks: [{ type: "command", command: commandFor(script), timeout: timeoutSec }] };
}

function cleanBridgeHooks(events) {
  const out = {};
  for (const [event, groups] of Object.entries(events ?? {})) {
    const kept = (groups || []).filter((g) => g && !isBridgeEntry(g));
    if (kept.length) out[event] = kept;
  }
  return out;
}

// ===== ZCode (~/.zcode/cli/config.json, formato {enabled, events}) =====

function registerZcode(remove) {
  // Sin config de ZCode no hay dónde registrar (ni qué quitar). No se crea uno
  // vacío: sin modelo ni proveedor ZCode lo rechaza ("Model config is missing").
  // Sin este chequeo el instalador entero moría aquí y no llegaba a Claude.
  if (!fs.existsSync(ZCODE_CONFIG)) {
    console.log(`hooks ZCode: sin config (${ZCODE_CONFIG}), se omite`);
    return;
  }
  const raw = fs.readFileSync(ZCODE_CONFIG, "utf8");
  const cfg = JSON.parse(raw);

  const hooks = cfg.hooks ?? {};
  const events = cleanBridgeHooks(hooks.events);

  if (remove) {
    cfg.hooks = { ...hooks, events };
    if (!Object.keys(events).length) delete cfg.hooks.events;
    fs.writeFileSync(ZCODE_CONFIG, JSON.stringify(cfg, null, 2));
    console.log("hooks del puente eliminados del config de ZCode");
    return;
  }

  // Backup con fecha ANTES de tocar.
  const backup = `${ZCODE_CONFIG}.backup-bridge-${new Date().toISOString().slice(0, 10)}`;
  if (!fs.existsSync(backup)) fs.writeFileSync(backup, raw);

  events.Stop = [...(events.Stop ?? []), hookEntry(STOP_HOOK, 120)];
  events.SessionStart = [...(events.SessionStart ?? []), hookEntry(SESSION_HOOK, 30)];

  // enabled DESPUÉS del spread: registrar tiene que activar los hooks. Antes el
  // spread pisaba el true y un enabled: false se quedaba en false.
  cfg.hooks = { ...hooks, enabled: true, events };
  fs.writeFileSync(ZCODE_CONFIG, JSON.stringify(cfg, null, 2));
  console.log(`hooks ZCode registrados (backup: ${path.basename(backup)})`);
}

// ===== Claude Code (~/.claude/settings.json, formato {Event: [{matcher, hooks}]}) =====

function registerClaude(remove, settingsPath) {
  let raw = "{}";
  try {
    raw = fs.readFileSync(settingsPath, "utf8");
  } catch {
    // sin settings.json → se crea
  }
  const cfg = JSON.parse(raw);
  const events = cleanBridgeHooks(cfg.hooks);

  if (remove) {
    if (Object.keys(events).length) cfg.hooks = events;
    else delete cfg.hooks;
    fs.writeFileSync(settingsPath, JSON.stringify(cfg, null, 2));
    console.log("hooks del puente eliminados del settings de Claude");
    return;
  }

  const backup = `${settingsPath}.backup-bridge-${new Date().toISOString().slice(0, 10)}`;
  if (!fs.existsSync(backup) && raw !== "{}") fs.writeFileSync(backup, raw);

  // Claude agrupa con matcher ("" = todos) y exige el campo timeout en segundos.
  const claudeEntry = (script, timeoutSec) => ({
    matcher: "",
    hooks: [{ type: "command", command: commandFor(script), timeout: timeoutSec }],
  });
  events.Stop = [...(events.Stop ?? []), claudeEntry(STOP_HOOK, 120)];
  events.SessionStart = [...(events.SessionStart ?? []), claudeEntry(SESSION_HOOK, 30)];

  cfg.hooks = events;
  fs.writeFileSync(settingsPath, JSON.stringify(cfg, null, 2));
  console.log(`hooks Claude registrados (backup: ${path.basename(backup)})`);
}

function main() {
  const remove = process.argv.includes("--remove");
  registerZcode(remove);
  // Una cuenta por carpeta de config: los hooks deben estar en todas (una
  // corrida con la cuenta Personal lee SU settings.json, no el de ~/.claude).
  for (const acct of CLAUDE_ACCOUNTS) {
    if (!fs.existsSync(acct.dir)) {
      console.log(`hooks Claude ${acct.label}: sin carpeta (${acct.dir}), se omite`);
      continue;
    }
    try {
      registerClaude(remove, path.join(acct.dir, "settings.json"));
      console.log(`  (cuenta ${acct.label}: ${acct.dir})`);
    } catch (e) {
      console.warn(`hooks Claude ${acct.label}: ${e.message} (sigue sin ellos)`);
    }
  }
  console.log(`  Stop         → ${STOP_HOOK}`);
  console.log(`  SessionStart → ${SESSION_HOOK}`);
}

try {
  main();
} catch (err) {
  console.error("no se pudo registrar:", err?.message ?? err);
  process.exit(1);
}
