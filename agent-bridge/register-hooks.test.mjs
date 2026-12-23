#!/usr/bin/env node
/**
 * Pruebas de register-hooks.mjs.
 *
 * Corren el script REAL contra un HOME temporal (USERPROFILE y HOME apuntan a
 * una carpeta de %TEMP%), así que nunca tocan ~/.zcode ni ~/.claude. Cada caso
 * arma las configs que necesita, corre el instalador y revisa lo que quedó.
 *
 * Uso: npm run agent-bridge:test   (o: node --test agent-bridge/register-hooks.test.mjs)
 * PRD: docs/prds/cristian/agente/2026-12-23-hooks-duplicados.md
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const BRIDGE_DIR = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(BRIDGE_DIR, "register-hooks.mjs");
const STOP_HOOK = path.join(BRIDGE_DIR, "hooks", "stop-hook.mjs");
const SESSION_HOOK = path.join(BRIDGE_DIR, "hooks", "session-hook.mjs");
const WIN = process.platform === "win32";
const onlyWin = { skip: WIN ? false : "solo aplica en Windows (rutas sin mayúsculas)" };
const EVENTS = ["Stop", "SessionStart"];
const today = () => new Date().toISOString().slice(0, 10);

// ── Fixtures: mismas formas que escribe el instalador y las configs reales ──

const cmd = (script) => `node "${script}"`;
/** Grupo con formato ZCode: { hooks: [{ type, command, timeout }] } */
const zEntry = (script = STOP_HOOK, timeout = 120) => ({
  hooks: [{ type: "command", command: cmd(script), timeout }],
});
/** Grupo con formato Claude: { matcher, hooks: [...] } */
const cEntry = (script = STOP_HOOK, timeout = 120, matcher = "") => ({
  matcher,
  hooks: [{ type: "command", command: cmd(script), timeout }],
});
const withCommand = (entry, command) => ({
  ...entry,
  hooks: entry.hooks.map((h) => ({ ...h, command })),
});
/** Misma ruta con la letra de la unidad en minúscula (c:\…). */
const lowerDrive = (command) =>
  command.replace(/^[A-Za-z]:/, (d) => d.toLowerCase());
/** Hook ajeno al puente, formato ZCode. */
const foreignZ = (name, timeout = 10) => ({
  hooks: [{ type: "command", command: `echo ${name}`, timeout }],
});
/** Hook ajeno al puente, formato Claude (los curl de la config Enterprise). */
const foreignC = (name, timeout = 10) => ({
  matcher: "*",
  hooks: [{ type: "command", command: `curl.exe ${name}`, timeout }],
});
/** n copias de cada entrada del puente (el estado previo al arreglo). */
const copiesZ = (n) => ({
  Stop: Array(n).fill(zEntry()),
  SessionStart: Array(n).fill(zEntry(SESSION_HOOK, 30)),
});
const copiesC = (n) => ({
  Stop: Array(n).fill(cEntry()),
  SessionStart: Array(n).fill(cEntry(SESSION_HOOK, 30)),
});
/** Los hooks curl que vive en ~/.claude/settings.json, sin los del puente. */
const CURLS = {
  Stop: [foreignC("continued"), foreignC("stop", 615)],
  PermissionRequest: [foreignC("permission", 615)],
  PostToolUse: [foreignC("continued")],
  UserPromptSubmit: [foreignC("continued")],
};

/**
 * Prepara un HOME temporal con las configs indicadas y corre el instalador.
 * `run()` acepta llamadas repetidas sobre el mismo HOME (idempotencia).
 *   zcode / claude / personal: config a escribir (objeto o texto)
 *   zcode:                    por defecto {} (en la máquina real siempre existe);
 *                             null para simular que no hay config de ZCode
 *   dirs:                     carpetas a crear sin archivo ("claude" | "personal")
 *   accounts:                 valor de CLAUDE_ACCOUNTS; puede ser función del HOME
 */
function scenario({ zcode = {}, claude, personal, dirs = [], accounts } = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "bridge-hooks-"));
  const files = {
    zcode: path.join(home, ".zcode", "cli", "config.json"),
    claude: path.join(home, ".claude", "settings.json"),
    personal: path.join(home, ".claude-personal", "settings.json"),
  };
  const write = (file, content) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(
      file,
      typeof content === "string" ? content : JSON.stringify(content, null, 2),
    );
  };
  if (zcode !== null) write(files.zcode, zcode);
  if (claude !== undefined) write(files.claude, claude);
  if (personal !== undefined) write(files.personal, personal);
  for (const d of dirs) fs.mkdirSync(path.dirname(files[d]), { recursive: true });

  const env = { ...process.env, USERPROFILE: home, HOME: home };
  delete env.CLAUDE_ACCOUNTS;
  if (accounts !== undefined) {
    const value = typeof accounts === "function" ? accounts(home) : accounts;
    env.CLAUDE_ACCOUNTS = typeof value === "string" ? value : JSON.stringify(value);
  }
  const run = (...args) => {
    const r = spawnSync(process.execPath, [SCRIPT, ...args], {
      env,
      encoding: "utf8",
      cwd: path.dirname(BRIDGE_DIR),
    });
    return { code: r.status, out: r.stdout, err: r.stderr };
  };
  const raw = (file) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null);
  const read = (file) => {
    const text = raw(file);
    return text === null ? null : JSON.parse(text);
  };
  /** Eventos de hooks: ZCode los tiene en hooks.events y Claude en hooks. */
  const events = (file) => {
    const cfg = read(file);
    return cfg?.hooks?.events ?? cfg?.hooks ?? {};
  };
  const backups = (file) =>
    fs.readdirSync(path.dirname(file)).filter((f) =>
      f.startsWith(`${path.basename(file)}.backup-bridge-`),
    );
  return {
    home,
    files,
    run,
    raw,
    read,
    events,
    backups,
    clean: () => fs.rmSync(home, { recursive: true, force: true }),
  };
}

const groupsOf = (s, file, event) => {
  const g = s.events(file)?.[event];
  return Array.isArray(g) ? g : [];
};
/** Un grupo es del puente si algún hook apunta a la carpeta agent-bridge. */
const isBridge = (g) =>
  (Array.isArray(g?.hooks) ? g.hooks : []).some((h) =>
    String(h?.command).includes("agent-bridge"),
  );
const bridgeIn = (s, file, event) => groupsOf(s, file, event).filter(isBridge).length;
const hooksIn = (s, file, event) =>
  groupsOf(s, file, event).reduce((n, g) => n + (g.hooks?.length ?? 0), 0);
const withoutBridge = (s, file, event) =>
  groupsOf(s, file, event).filter((g) => !isBridge(g));
/** El resultado sano: un hook del puente en Stop y uno en SessionStart. */
function assertOneEach(s, file) {
  for (const ev of EVENTS) {
    assert.equal(bridgeIn(s, file, ev), 1, `${ev} debe quedar con un hook del puente`);
  }
}

/** Registra una prueba con limpieza automática del HOME temporal. */
function scenarioTest(name, opts, body, testOpts = {}) {
  test(name, testOpts, async () => {
    const s = scenario(opts);
    try {
      await body(s);
    } finally {
      s.clean();
    }
  });
}

// ── Guarda ───────────────────────────────────────────────────────────────────
// Si el HOME temporal no se respeta, el instalador correría contra las configs
// REALES. Se verifica antes de cualquier corrida y aborta todo el archivo.
{
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "bridge-hooks-guard-"));
  const r = spawnSync(
    process.execPath,
    ["-e", "console.log(require('os').homedir())"],
    { env: { ...process.env, USERPROFILE: home, HOME: home }, encoding: "utf8" },
  );
  fs.rmSync(home, { recursive: true, force: true });
  const norm = (p) => (WIN ? path.resolve(p).toLowerCase() : path.resolve(p));
  if (norm(r.stdout.trim()) !== norm(home)) {
    throw new Error(
      `abortado: os.homedir() ignoró el HOME temporal (${r.stdout.trim()}); ` +
        "el instalador no se corrió ni una vez",
    );
  }
}

// ─── ZCode: registro en ~/.zcode/cli/config.json ─────────────────────────────

scenarioTest("Z1: config sin hooks → registra 1 Stop + 1 SessionStart y activa hooks", { zcode: { model: "m" } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.equal(s.read(s.files.zcode).hooks.enabled, true);
  assertOneEach(s, s.files.zcode);
});

scenarioTest("Z2: hooks.events vacío → registra 1 y 1", { zcode: { hooks: { enabled: true, events: {} } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assertOneEach(s, s.files.zcode);
});

scenarioTest("Z3 (el arreglo): config ya registrada con 1 copia → otra corrida deja 1 y 1", { zcode: { hooks: { enabled: true, events: copiesZ(1) } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assertOneEach(s, s.files.zcode);
  for (const ev of EVENTS) assert.equal(hooksIn(s, s.files.zcode, ev), 1, `${ev} sin nada extra`);
});

scenarioTest("Z4 (estado real): 3 copias por evento → queda 1 y 1", { zcode: { hooks: { enabled: true, events: copiesZ(3) } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assertOneEach(s, s.files.zcode);
  for (const ev of EVENTS) assert.equal(hooksIn(s, s.files.zcode, ev), 1, `${ev} sin nada extra`);
});

scenarioTest(
  "Z5: 5 copias en Stop y 2 en SessionStart → queda 1 y 1",
  {
    zcode: {
      hooks: {
        enabled: true,
        events: {
          Stop: Array(5).fill(zEntry()),
          SessionStart: Array(2).fill(zEntry(SESSION_HOOK, 30)),
        },
      },
    },
  },
  (s) => {
    const r = s.run();
    assert.equal(r.code, 0, r.err);
    assertOneEach(s, s.files.zcode);
    for (const ev of EVENTS) assert.equal(hooksIn(s, s.files.zcode, ev), 1, `${ev} sin nada extra`);
  },
);

scenarioTest(
  "Z6: ruta escrita con la unidad en minúscula → se detecta igual",
  {
    zcode: {
      hooks: {
        enabled: true,
        events: {
          Stop: [withCommand(zEntry(), lowerDrive(cmd(STOP_HOOK)))],
          SessionStart: [withCommand(zEntry(SESSION_HOOK, 30), lowerDrive(cmd(SESSION_HOOK)))],
        },
      },
    },
  },
  (s) => {
    const r = s.run();
    assert.equal(r.code, 0, r.err);
    assertOneEach(s, s.files.zcode);
  },
  onlyWin,
);

scenarioTest("Z7: hook ajeno en Stop → se conserva y queda 1 del puente", { zcode: { hooks: { enabled: true, events: { Stop: [foreignZ("hola"), zEntry()] } } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assertOneEach(s, s.files.zcode);
  assert.deepEqual(withoutBridge(s, s.files.zcode, "Stop"), [foreignZ("hola")]);
  assert.equal(hooksIn(s, s.files.zcode, "Stop"), 2);
});

scenarioTest("Z8: solo hooks ajenos → se conservan y se agregan 1 y 1", { zcode: { hooks: { enabled: true, events: { Stop: [foreignZ("a")], SessionStart: [foreignZ("b")] } } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assertOneEach(s, s.files.zcode);
  assert.deepEqual(withoutBridge(s, s.files.zcode, "Stop"), [foreignZ("a")]);
  assert.deepEqual(withoutBridge(s, s.files.zcode, "SessionStart"), [foreignZ("b")]);
});

scenarioTest("Z9: hooks.enabled venía en false → el registro lo deja en true", { zcode: { hooks: { enabled: false, events: { Stop: [zEntry()] } } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.equal(s.read(s.files.zcode).hooks.enabled, true);
  assertOneEach(s, s.files.zcode);
});

scenarioTest(
  "Z10: claves ajenas del config (mcp, model, provider, plugins) quedan idénticas",
  {
    zcode: {
      mcp: { servers: { rea: { enabled: false } } },
      model: "builtin:x",
      provider: { zai: { apiKey: "k", enabled: true } },
      plugins: { enabledPlugins: { "a@b": true } },
      hooks: { enabled: true, events: copiesZ(3) },
    },
  },
  (s) => {
    const r = s.run();
    assert.equal(r.code, 0, r.err);
    const { hooks, ...rest } = s.read(s.files.zcode);
    assert.deepEqual(rest, {
      mcp: { servers: { rea: { enabled: false } } },
      model: "builtin:x",
      provider: { zai: { apiKey: "k", enabled: true } },
      plugins: { enabledPlugins: { "a@b": true } },
    });
    assertOneEach(s, s.files.zcode);
  },
);

scenarioTest("Z11: clave ajena dentro de hooks se conserva", { zcode: { hooks: { enabled: true, timeout: 500, events: { Stop: [zEntry()] } } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.equal(s.read(s.files.zcode).hooks.timeout, 500);
  assertOneEach(s, s.files.zcode);
});

scenarioTest("Z12: evento ajeno (PreToolUse) queda intacto", { zcode: { hooks: { enabled: true, events: { PreToolUse: [foreignZ("p1"), foreignZ("p2")], Stop: [zEntry()] } } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(groupsOf(s, s.files.zcode, "PreToolUse"), [foreignZ("p1"), foreignZ("p2")]);
  assertOneEach(s, s.files.zcode);
});

scenarioTest("Z13: Stop venía vacío → queda con 1", { zcode: { hooks: { enabled: true, events: { Stop: [], SessionStart: [zEntry(SESSION_HOOK, 30)] } } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assertOneEach(s, s.files.zcode);
});

scenarioTest("Z14: un grupo null junto a una entrada del puente → no rompe y se descarta", { zcode: { hooks: { enabled: true, events: { Stop: [null, zEntry()] } } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(groupsOf(s, s.files.zcode, "Stop"), [zEntry()]);
});

scenarioTest("Z15: grupo con hooks que no es un array → no rompe y se conserva", { zcode: { hooks: { enabled: true, events: { Stop: [{ hooks: "texto" }, zEntry()] } } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(withoutBridge(s, s.files.zcode, "Stop"), [{ hooks: "texto" }]);
  assertOneEach(s, s.files.zcode);
});

scenarioTest("Z16: hook ajeno sin command → se conserva", { zcode: { hooks: { enabled: true, events: { Stop: [{ hooks: [{ type: "command" }] }, zEntry()] } } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(withoutBridge(s, s.files.zcode, "Stop"), [{ hooks: [{ type: "command" }] }]);
  assertOneEach(s, s.files.zcode);
});

scenarioTest("Z17: grupo mixto (hook del puente + ajeno) → se reemplaza por la entrada limpia", { zcode: { hooks: { enabled: true, events: { Stop: [{ hooks: [...zEntry().hooks, ...foreignZ("ajeno", 5).hooks] }] } } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(groupsOf(s, s.files.zcode, "Stop"), [zEntry()]);
});

scenarioTest("Z18: grupo con hooks vacío → se conserva (no es del puente)", { zcode: { hooks: { enabled: true, events: { Stop: [{ hooks: [] }, zEntry()] } } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(withoutBridge(s, s.files.zcode, "Stop"), [{ hooks: [] }]);
  assertOneEach(s, s.files.zcode);
});

scenarioTest(
  "Z62: hooks sin clave enabled → el registro la deja en true",
  { zcode: { hooks: { events: { Stop: [foreignZ("x")] } } } },
  (s) => {
    const r = s.run();
    assert.equal(r.code, 0, r.err);
    assert.equal(s.read(s.files.zcode).hooks.enabled, true);
    assert.deepEqual(withoutBridge(s, s.files.zcode, "Stop"), [foreignZ("x")]);
    assertOneEach(s, s.files.zcode);
  },
);

// ─── Claude Enterprise: ~/.claude/settings.json ──────────────────────────────

scenarioTest("C19: carpeta sin settings.json → se crea con 1 y 1 y sin backup", { dirs: ["claude"] }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assertOneEach(s, s.files.claude);
  assert.deepEqual(s.backups(s.files.claude), []);
});

scenarioTest("C20 (estado real): 2 copias por evento → queda 1 y 1", { claude: { hooks: copiesC(2) } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assertOneEach(s, s.files.claude);
});

scenarioTest(
  "C21 (estado real): 2 del puente + hooks curl ajenos → 1 del puente y los curl intactos",
  {
    claude: {
      hooks: {
        Stop: [cEntry(), cEntry(), ...CURLS.Stop],
        SessionStart: copiesC(2).SessionStart,
        PermissionRequest: CURLS.PermissionRequest,
        PostToolUse: CURLS.PostToolUse,
        UserPromptSubmit: CURLS.UserPromptSubmit,
      },
    },
  },
  (s) => {
    const r = s.run();
    assert.equal(r.code, 0, r.err);
    assertOneEach(s, s.files.claude);
    for (const [ev, groups] of Object.entries(CURLS)) {
      assert.deepEqual(withoutBridge(s, s.files.claude, ev), groups, ev);
    }
  },
);

scenarioTest(
  "C22: entrada del puente sin matcher → se detecta igual",
  {
    claude: {
      hooks: {
        Stop: [{ hooks: [{ type: "command", command: cmd(STOP_HOOK), timeout: 120 }] }],
        SessionStart: [{ hooks: [{ type: "command", command: cmd(SESSION_HOOK), timeout: 30 }] }],
      },
    },
  },
  (s) => {
    const r = s.run();
    assert.equal(r.code, 0, r.err);
    assertOneEach(s, s.files.claude);
  },
);

scenarioTest(
  "C23: ruta escrita con la unidad en minúscula → se detecta igual",
  {
    claude: {
      hooks: {
        Stop: [withCommand(cEntry(), lowerDrive(cmd(STOP_HOOK)))],
        SessionStart: [withCommand(cEntry(SESSION_HOOK, 30), lowerDrive(cmd(SESSION_HOOK)))],
      },
    },
  },
  (s) => {
    const r = s.run();
    assert.equal(r.code, 0, r.err);
    assertOneEach(s, s.files.claude);
  },
  onlyWin,
);

scenarioTest(
  "C24: claves ajenas del settings (permissions, model, env) quedan idénticas",
  {
    claude: {
      permissions: { allow: ["Bash"] },
      model: "opus",
      env: { FOO: "1" },
      hooks: copiesC(2),
    },
  },
  (s) => {
    const r = s.run();
    assert.equal(r.code, 0, r.err);
    const { hooks, ...rest } = s.read(s.files.claude);
    assert.deepEqual(rest, { permissions: { allow: ["Bash"] }, model: "opus", env: { FOO: "1" } });
    assertOneEach(s, s.files.claude);
  },
);

scenarioTest("C25: timeouts distintos se normalizan (Stop 120, SessionStart 30)", { claude: { hooks: { Stop: [cEntry(STOP_HOOK, 60)], SessionStart: [cEntry(SESSION_HOOK, 99)] } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(groupsOf(s, s.files.claude, "Stop"), [cEntry()]);
  assert.deepEqual(groupsOf(s, s.files.claude, "SessionStart"), [cEntry(SESSION_HOOK, 30)]);
});

scenarioTest("C26: el orden relativo de los hooks ajenos se conserva", { claude: { hooks: { Stop: [foreignC("z"), cEntry(), foreignC("a")] } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(withoutBridge(s, s.files.claude, "Stop"), [foreignC("z"), foreignC("a")]);
  assertOneEach(s, s.files.claude);
});

// ─── Claude Personal: ~/.claude-personal/settings.json ───────────────────────

scenarioTest("P27 (estado real): carpeta con 2 copias → queda 1 y 1", { personal: { hooks: copiesC(2) } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assertOneEach(s, s.files.personal);
});

scenarioTest("P28: carpeta Personal sin settings.json → se crea con 1 y 1", { dirs: ["personal"] }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assertOneEach(s, s.files.personal);
});

scenarioTest("P29: carpeta Personal inexistente → se omite y no se crea", { zcode: {} }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Personal: sin carpeta/);
  assert.equal(fs.existsSync(path.dirname(s.files.personal)), false);
  assertOneEach(s, s.files.zcode);
});

scenarioTest("P30: Enterprise y Personal juntas → ambas quedan 1 y 1", { claude: { hooks: copiesC(2) }, personal: { hooks: copiesC(2) } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assertOneEach(s, s.files.claude);
  assertOneEach(s, s.files.personal);
});

// ─── Backups ─────────────────────────────────────────────────────────────────

scenarioTest("B31: el primer registro guarda el contenido previo exacto", { zcode: { model: "m" } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(s.backups(s.files.zcode), [`config.json.backup-bridge-${today()}`]);
  const backup = path.join(path.dirname(s.files.zcode), s.backups(s.files.zcode)[0]);
  assert.equal(fs.readFileSync(backup, "utf8"), JSON.stringify({ model: "m" }, null, 2));
});

scenarioTest("B32: una segunda corrida el mismo día no sobrescribe el backup", { zcode: { model: "m" } }, (s) => {
  s.run();
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.equal(s.backups(s.files.zcode).length, 1);
  const backup = path.join(path.dirname(s.files.zcode), s.backups(s.files.zcode)[0]);
  assert.equal(fs.readFileSync(backup, "utf8"), JSON.stringify({ model: "m" }, null, 2));
});

scenarioTest("B33: el backup de Claude guarda el contenido previo exacto", { claude: { a: 1 } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(s.backups(s.files.claude), [`settings.json.backup-bridge-${today()}`]);
  const backup = path.join(path.dirname(s.files.claude), s.backups(s.files.claude)[0]);
  assert.equal(fs.readFileSync(backup, "utf8"), JSON.stringify({ a: 1 }, null, 2));
});

scenarioTest("B34: Claude sin settings.json previo → no crea backup", { dirs: ["claude"] }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(s.backups(s.files.claude), []);
});

scenarioTest("B35: --remove no crea backups", { zcode: { hooks: { enabled: true, events: copiesZ(3) } }, claude: { hooks: copiesC(2) } }, (s) => {
  const r = s.run("--remove");
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(s.backups(s.files.zcode), []);
  assert.deepEqual(s.backups(s.files.claude), []);
});

// ─── --remove ────────────────────────────────────────────────────────────────

scenarioTest("R36: --remove sobre 3 copias → quedan 0 y events se borra al quedar vacío", { zcode: { hooks: { enabled: true, events: copiesZ(3) } } }, (s) => {
  const r = s.run("--remove");
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(s.read(s.files.zcode), { hooks: { enabled: true } });
});

scenarioTest("R37: --remove conserva el evento ajeno", { zcode: { hooks: { enabled: true, events: { ...copiesZ(3), PreToolUse: [foreignZ("x")] } } } }, (s) => {
  const r = s.run("--remove");
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(s.read(s.files.zcode), {
    hooks: { enabled: true, events: { PreToolUse: [foreignZ("x")] } },
  });
});

scenarioTest("R38: --remove en Claude deja solo los curl", { claude: { hooks: { Stop: [cEntry(), cEntry(), foreignC("continued")], SessionStart: copiesC(2).SessionStart } } }, (s) => {
  const r = s.run("--remove");
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(s.read(s.files.claude), { hooks: { Stop: [foreignC("continued")] } });
});

scenarioTest("R39: --remove también limpia la cuenta Personal", { personal: { hooks: copiesC(2) } }, (s) => {
  const r = s.run("--remove");
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(s.read(s.files.personal), {});
});

scenarioTest("R40: --remove sobre un config sin hooks no rompe", { zcode: { model: "m" } }, (s) => {
  const r = s.run("--remove");
  assert.equal(r.code, 0, r.err);
  assert.equal(s.read(s.files.zcode).model, "m");
  assert.deepEqual(s.events(s.files.zcode), {});
});

scenarioTest("R41: --remove conserva hooks.enabled y las claves ajenas de hooks", { zcode: { hooks: { enabled: true, timeout: 500, events: { Stop: [zEntry()], PreToolUse: [foreignZ("x")] } } } }, (s) => {
  const r = s.run("--remove");
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(s.read(s.files.zcode).hooks, {
    enabled: true,
    timeout: 500,
    events: { PreToolUse: [foreignZ("x")] },
  });
});

scenarioTest("R42: --remove no cambia hooks.enabled", { zcode: { hooks: { enabled: false, events: copiesZ(3) } } }, (s) => {
  const r = s.run("--remove");
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(s.read(s.files.zcode), { hooks: { enabled: false } });
});

// ─── Idempotencia ────────────────────────────────────────────────────────────

scenarioTest("I42: 3 corridas seguidas en ZCode → 1 y 1, y el archivo es idéntico byte a byte al de la 1.ª", { zcode: { model: "m" } }, (s) => {
  s.run();
  const first = s.raw(s.files.zcode);
  const r2 = s.run();
  const r3 = s.run();
  assert.equal(r2.code, 0, r2.err);
  assert.equal(r3.code, 0, r3.err);
  assert.equal(s.raw(s.files.zcode), first);
  assertOneEach(s, s.files.zcode);
});

scenarioTest("I43: 3 corridas seguidas en Claude → 1 y 1, y el archivo es idéntico byte a byte al de la 1.ª", { dirs: ["claude"] }, (s) => {
  s.run();
  const first = s.raw(s.files.claude);
  s.run();
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.equal(s.raw(s.files.claude), first);
  assertOneEach(s, s.files.claude);
});

scenarioTest(
  "I44 (estado real en las tres configs): 2 corridas → 1 y 1 en ZCode, Enterprise y Personal, sin cambios entre corridas",
  {
    zcode: { model: "m", hooks: { enabled: true, events: copiesZ(3) } },
    claude: { hooks: { ...CURLS, Stop: [cEntry(), cEntry(), ...CURLS.Stop], SessionStart: copiesC(2).SessionStart } },
    personal: { hooks: copiesC(2) },
  },
  (s) => {
    const r1 = s.run();
    const after1 = [s.raw(s.files.zcode), s.raw(s.files.claude), s.raw(s.files.personal)];
    const r2 = s.run();
    assert.equal(r1.code, 0, r1.err);
    assert.equal(r2.code, 0, r2.err);
    for (const f of [s.files.zcode, s.files.claude, s.files.personal]) {
      assertOneEach(s, f);
    }
    assert.deepEqual(
      [s.raw(s.files.zcode), s.raw(s.files.claude), s.raw(s.files.personal)],
      after1,
    );
    assert.deepEqual(withoutBridge(s, s.files.claude, "Stop"), CURLS.Stop);
  },
);

scenarioTest("I45: registro → --remove → registro → vuelve a quedar 1 y 1", { zcode: {}, dirs: ["claude"] }, (s) => {
  for (const args of [[], ["--remove"], []]) {
    const r = s.run(...args);
    assert.equal(r.code, 0, r.err);
  }
  assertOneEach(s, s.files.zcode);
  assertOneEach(s, s.files.claude);
});

// ─── Formato de la entrada registrada ────────────────────────────────────────

scenarioTest("F46: la entrada de ZCode es exactamente la esperada", { zcode: {} }, (s) => {
  s.run();
  assert.deepEqual(groupsOf(s, s.files.zcode, "Stop"), [zEntry()]);
  assert.deepEqual(groupsOf(s, s.files.zcode, "SessionStart"), [zEntry(SESSION_HOOK, 30)]);
});

scenarioTest("F47: la entrada de Claude es exactamente la esperada (con matcher vacío)", { dirs: ["claude"] }, (s) => {
  s.run();
  assert.deepEqual(groupsOf(s, s.files.claude, "Stop"), [cEntry()]);
  assert.deepEqual(groupsOf(s, s.files.claude, "SessionStart"), [cEntry(SESSION_HOOK, 30)]);
});

scenarioTest("F48: la entrada de ZCode no lleva claves extra (schema estricto)", { zcode: {} }, (s) => {
  s.run();
  const [group] = groupsOf(s, s.files.zcode, "Stop");
  assert.deepEqual(Object.keys(group), ["hooks"]);
  assert.deepEqual(Object.keys(group.hooks[0]), ["type", "command", "timeout"]);
});

scenarioTest("F49: el comando apunta a los scripts reales del repo y va entre comillas dobles", { zcode: {} }, (s) => {
  s.run();
  assert.equal(fs.existsSync(STOP_HOOK), true);
  assert.equal(fs.existsSync(SESSION_HOOK), true);
  const [[stop], [session]] = EVENTS.map((ev) => groupsOf(s, s.files.zcode, ev)[0].hooks);
  assert.equal(stop.command, cmd(STOP_HOOK));
  assert.equal(session.command, cmd(SESSION_HOOK));
});

scenarioTest("F50: el config de ZCode se escribe como JSON con indentación de 2", { zcode: { model: "m" } }, (s) => {
  s.run();
  assert.equal(s.raw(s.files.zcode), JSON.stringify(s.read(s.files.zcode), null, 2));
});

// ─── Robustez ────────────────────────────────────────────────────────────────

scenarioTest(
  "X51: una cuenta con carpeta inexistente se omite sin afectar el resto",
  { zcode: {}, accounts: (home) => [{ id: "x", label: "Inexistente", dir: path.join(home, "no-existe") }] },
  (s) => {
    const r = s.run();
    assert.equal(r.code, 0, r.err);
    assert.match(r.out, /Inexistente: sin carpeta/);
    assertOneEach(s, s.files.zcode);
  },
);

scenarioTest(
  "X52: CLAUDE_ACCOUNTS con JSON inválido → avisa y usa el registro por defecto",
  { zcode: {}, dirs: ["claude"], accounts: "no-es-json" },
  (s) => {
    const r = s.run();
    assert.equal(r.code, 0, r.err);
    assert.match(r.err, /CLAUDE_ACCOUNTS no es JSON válido/);
    assertOneEach(s, s.files.claude);
  },
);

scenarioTest(
  "X53: dos cuentas custom con 2 copias cada una → ambas quedan 1 y 1",
  {
    accounts: (home) =>
      ["cuenta-a", "cuenta-b"].map((n) => {
        const dir = path.join(home, n);
        fs.mkdirSync(dir);
        fs.writeFileSync(path.join(dir, "settings.json"), JSON.stringify({ hooks: copiesC(2) }));
        return { id: n, label: n, dir };
      }),
  },
  (s) => {
    const r = s.run();
    assert.equal(r.code, 0, r.err);
    for (const n of ["cuenta-a", "cuenta-b"]) {
      assertOneEach(s, path.join(s.home, n, "settings.json"));
    }
  },
);

scenarioTest("X54: config de ZCode con JSON roto → sale con código 1 y no toca el archivo", { zcode: '{ "hooks": ' }, (s) => {
  const before = s.raw(s.files.zcode);
  const r = s.run();
  assert.equal(r.code, 1);
  assert.match(r.err, /no se pudo registrar/);
  assert.equal(s.raw(s.files.zcode), before);
});

scenarioTest("X55: hook ajeno con command que no es texto → no rompe y se conserva", { zcode: { hooks: { enabled: true, events: { Stop: [{ hooks: [{ type: "command", command: 42, timeout: 1 }] }, zEntry()] } } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(withoutBridge(s, s.files.zcode, "Stop"), [
    { hooks: [{ type: "command", command: 42, timeout: 1 }] },
  ]);
  assertOneEach(s, s.files.zcode);
});

scenarioTest("X56: events.Stop no es un array → sale con código 1 y no toca el archivo", { zcode: { hooks: { enabled: true, events: { Stop: {} } } } }, (s) => {
  const before = s.raw(s.files.zcode);
  const r = s.run();
  assert.equal(r.code, 1);
  assert.match(r.err, /no se pudo registrar/);
  assert.equal(s.raw(s.files.zcode), before);
});

scenarioTest(
  "X57 (limitación documentada): una entrada que apunta a otra carpeta del repo no se detecta y se conserva",
  {
    zcode: {
      hooks: {
        enabled: true,
        events: {
          Stop: [
            withCommand(
              zEntry(),
              "node \"D:\\otro\\hermes_task_traker\\agent-bridge\\hooks\\stop-hook.mjs\"",
            ),
          ],
        },
      },
    },
  },
  (s) => {
    const r = s.run();
    assert.equal(r.code, 0, r.err);
    assert.deepEqual(groupsOf(s, s.files.zcode, "Stop"), [
      withCommand(
        zEntry(),
        "node \"D:\\otro\\hermes_task_traker\\agent-bridge\\hooks\\stop-hook.mjs\"",
      ),
      zEntry(),
    ]);
  },
);

scenarioTest("X58: hooks sin events → se crea events con 1 y 1", { zcode: { hooks: { enabled: true } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(Object.keys(s.events(s.files.zcode)).sort(), [...EVENTS].sort());
  assertOneEach(s, s.files.zcode);
});

scenarioTest("X59: un grupo null en un evento ajeno se descarta", { zcode: { hooks: { enabled: true, events: { Stop: [zEntry()], PreToolUse: [null] } } } }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.equal("PreToolUse" in s.events(s.files.zcode), false);
});

scenarioTest("X60: la salida dice qué registró y a qué ruta", { zcode: {} }, (s) => {
  const r = s.run();
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /hooks ZCode registrados/);
  assert.match(r.out, /Stop\s+→/);
  assert.ok(r.out.includes(STOP_HOOK));
  assert.ok(r.out.includes(SESSION_HOOK));
});

scenarioTest(
  "X61: sin config de ZCode → lo omite con aviso, no lo crea y sigue con Claude",
  { zcode: null, dirs: ["claude"] },
  (s) => {
    const r = s.run();
    assert.equal(r.code, 0, r.err);
    assert.match(r.out, /hooks ZCode: sin config/);
    assert.equal(fs.existsSync(s.files.zcode), false);
    assertOneEach(s, s.files.claude);
  },
);

scenarioTest(
  "X63: sin config de ZCode, --remove también lo omite y limpia Claude",
  { zcode: null, claude: { hooks: copiesC(2) } },
  (s) => {
    const r = s.run("--remove");
    assert.equal(r.code, 0, r.err);
    assert.match(r.out, /hooks ZCode: sin config/);
    assert.equal(fs.existsSync(s.files.zcode), false);
    assert.deepEqual(s.read(s.files.claude), {});
  },
);
