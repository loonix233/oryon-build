/**
 * Oryon para Windows.
 *
 * La app es un caparazón de Electron que arranca el servidor Next.js ya
 * compilado (`.next/standalone`) en 127.0.0.1, con su propia base SQLite en la
 * carpeta de datos del usuario, y abre la ventana. Así no hay Vercel, ni
 * límites de tiempo, ni base de datos remota: todo vive en este PC.
 *
 * El puente de MetaTrader 5 se lanza solo si existe Python. Si no, la app
 * funciona igual y las páginas que lo necesitan lo dicen.
 */
const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  Notification,
  crashReporter,
  dialog,
  ipcMain,
  nativeImage,
  shell,
} = require("electron");
const { autoUpdater } = require("electron-updater");
const { upgradeDatabase } = require("./schema-upgrade.cjs");
const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");

const APP_DIR = app.isPackaged
  ? path.join(process.resourcesPath, "app.asar.unpacked", "desktop", "app")
  : path.join(__dirname, "app");
const DEV_URL = process.env.ORYON_DESKTOP_URL || "";
const IS_DEV_URL = DEV_URL.length > 0;

// Nombre y carpeta de datos estables, aunque el paquete se llame oryon-build.
app.setName("Oryon");
app.setPath(
  "userData",
  process.env.ORYON_DESKTOP_USER_DATA
    ? path.resolve(process.env.ORYON_DESKTOP_USER_DATA)
    : path.join(app.getPath("appData"), "Oryon"),
);

/** @type {import("node:child_process").ChildProcess[]} */
const children = [];
let mainWindow = null;
let tray = null;
let serverChild = null;
let currentDbPath = "";
let currentAppUrl = "";
let pendingRoute = "";
let trayHintShown = false;
let shuttingDown = false;

/** Rutas que se pueden abrir desde la web con `oryon://…`. */
const DEEP_LINK_ROUTES = new Set(["/dashboard", "/riesgo", "/copy", "/bot"]);

function protocolRoute(raw) {
  if (typeof raw !== "string" || !raw.startsWith("oryon://")) return "";
  try {
    const url = new URL(raw);
    const route = `/${url.host}${url.pathname}`.replace(/\/+$/, "") || "/";
    return DEEP_LINK_ROUTES.has(route) ? route : "";
  } catch {
    return "";
  }
}

pendingRoute = protocolRoute(
  process.argv.find((arg) => arg.startsWith("oryon://")) ?? "",
);

const DEFAULT_DESKTOP_SETTINGS = {
  launchAtLogin: false,
  closeToTray: false,
  nativeNotifications: true,
  // Informes locales en %APPDATA%/Oryon/crashes.
  crashReports: true,
  // Si hay endpoint/DSN, se envían minidumps automáticamente salvo que se
  // desactive aquí. Sin endpoint no sale nada del equipo.
  remoteCrashReports: true,
};

function dataDir() {
  return app.getPath("userData");
}

function logPath() {
  return path.join(dataDir(), "oryon.log");
}

function log(line) {
  try {
    fs.mkdirSync(dataDir(), { recursive: true });
    fs.appendFileSync(
      logPath(),
      `[${new Date().toISOString()}] ${line}\n`,
      "utf8",
    );
  } catch {
    // El log nunca debe tumbar la app.
  }
}

function readConfig() {
  const file = path.join(dataDir(), "config.json");
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}

function writeConfig(config) {
  fs.mkdirSync(dataDir(), { recursive: true });
  fs.writeFileSync(
    path.join(dataDir(), "config.json"),
    JSON.stringify(config, null, 2),
    "utf8",
  );
}

function desktopSettings() {
  const config = readConfig();
  const saved =
    config.desktop && typeof config.desktop === "object" ? config.desktop : {};
  return { ...DEFAULT_DESKTOP_SETTINGS, ...saved };
}

function updateDesktopSettings(patch) {
  const config = readConfig();
  const current = desktopSettings();
  const next = { ...current };
  for (const key of [
    "launchAtLogin",
    "closeToTray",
    "nativeNotifications",
    "crashReports",
    "remoteCrashReports",
  ]) {
    if (typeof patch?.[key] === "boolean") next[key] = patch[key];
  }
  config.desktop = next;
  writeConfig(config);
  applyLoginItem();
  crashReporter.setUploadToServer(
    Boolean(crashSubmitUrl()) && next.remoteCrashReports !== false,
  );
  return next;
}

/** Windows: registrar o quitar Oryon del arranque automático. */
function applyLoginItem() {
  if (!app.isPackaged || process.platform !== "win32") return;
  const settings = desktopSettings();
  try {
    app.setLoginItemSettings({
      openAtLogin: settings.launchAtLogin === true,
      path: process.execPath,
      args: [],
    });
    log(`Arranque con Windows: ${settings.launchAtLogin ? "activado" : "desactivado"}`);
  } catch (error) {
    log(`No se pudo cambiar el arranque automático: ${error.message}`);
  }
}

function iconPath() {
  const packaged = path.join(APP_DIR, "public", "icon-192.png");
  if (fs.existsSync(packaged)) return packaged;
  const source = path.join(__dirname, "..", "public", "icon-192.png");
  if (fs.existsSync(source)) return source;
  return path.join(__dirname, "build", "icon.ico");
}

function showNativeNotification({ title, body, silent = false }) {
  if (!desktopSettings().nativeNotifications) return false;
  if (!Notification.isSupported()) return false;
  try {
    new Notification({
      title: String(title || "Oryon").slice(0, 120),
      body: String(body || "").slice(0, 500),
      icon: iconPath(),
      silent,
    }).show();
    return true;
  } catch (error) {
    log(`No se pudo mostrar la notificación nativa: ${error.message}`);
    return false;
  }
}

function crashDir() {
  return path.join(dataDir(), "crashes");
}

function writeCrash(kind, details) {
  if (!desktopSettings().crashReports) return;
  const payload = {
    timestamp: new Date().toISOString(),
    kind,
    appVersion: app.getVersion(),
    platform: process.platform,
    arch: process.arch,
    electron: process.versions.electron,
    details: details || {},
  };
  try {
    fs.mkdirSync(crashDir(), { recursive: true });
    const file = path.join(crashDir(), `crash-${Date.now()}.json`);
    fs.writeFileSync(file, JSON.stringify(payload, null, 2), "utf8");
    log(`[crash] ${kind} · ${file}`);
  } catch (error) {
    log(`[crash] no se pudo guardar el informe: ${error.message}`);
  }
}

/**
 * Acepta una URL de minidump o un DSN de Sentry/GlitchTip.
 * DSN: https://clave@host/123 → https://host/api/123/minidump/?sentry_key=clave
 */
function crashSubmitUrl() {
  const raw = (process.env.ORYON_CRASH_SUBMIT_URL || "").trim();
  if (!raw) return "";
  if (!raw.startsWith("http") || !raw.includes("@")) return raw;
  try {
    const url = new URL(raw);
    const key = url.username;
    const project = url.pathname.split("/").filter(Boolean).pop();
    if (!key || !project) return raw;
    return `${url.protocol}//${url.host}/api/${project}/minidump/?sentry_key=${encodeURIComponent(key)}`;
  } catch {
    return raw;
  }
}

function startCrashReporter() {
  const submitURL = crashSubmitUrl();
  try {
    const upload =
      Boolean(submitURL) &&
      desktopSettings().remoteCrashReports !== false;
    crashReporter.start({
      productName: "Oryon",
      companyName: "Oryon",
      submitURL: submitURL || "https://crash.invalid.oryon",
      uploadToServer: upload,
      compress: true,
      globalExtra: {
        appVersion: app.getVersion(),
        platform: process.platform,
        arch: process.arch,
      },
    });
    log(
      `Crash reporter: ${
        upload
          ? "remoto automático"
          : submitURL
            ? "remoto desactivado por el usuario"
            : "solo informes locales"
      }`,
    );
  } catch (error) {
    log(`Crash reporter no disponible: ${error.message}`);
  }
}

startCrashReporter();

process.on("uncaughtException", (error) => {
  writeCrash("uncaughtException", {
    message: error?.message ?? String(error),
    stack: String(error?.stack ?? "").slice(0, 8_000),
  });
});

process.on("unhandledRejection", (reason) => {
  writeCrash("unhandledRejection", {
    reason:
      reason instanceof Error
        ? reason.message
        : String(reason).slice(0, 2_000),
    stack:
      reason instanceof Error ? String(reason.stack ?? "").slice(0, 8_000) : "",
  });
});

function backupsDir() {
  return path.join(dataDir(), "backups");
}

function showMainWindow() {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function setupTray() {
  if (tray) return;
  try {
    const image = nativeImage.createFromPath(iconPath());
    if (image.isEmpty()) {
      log("No se encontró un icono para la bandeja.");
      return;
    }
    tray = new Tray(image.resize({ width: 16, height: 16 }));
    tray.setToolTip("Oryon");
    const menu = Menu.buildFromTemplate([
      { label: "Abrir Oryon", click: showMainWindow },
      {
        label: "Abrir en el navegador",
        click: () => {
          if (currentAppUrl) void shell.openExternal(currentAppUrl);
        },
      },
      { type: "separator" },
      {
        label: "Abrir copias de seguridad",
        click: () => {
          fs.mkdirSync(backupsDir(), { recursive: true });
          void shell.openPath(backupsDir());
        },
      },
      {
        label: "Abrir carpeta de datos",
        click: () => void shell.openPath(dataDir()),
      },
      {
        label: "Informes de fallos",
        click: () => {
          fs.mkdirSync(crashDir(), { recursive: true });
          void shell.openPath(crashDir());
        },
      },
      { type: "separator" },
      {
        label: "Salir",
        click: () => {
          shuttingDown = true;
          app.quit();
        },
      },
    ]);
    tray.setContextMenu(menu);
    tray.on("click", showMainWindow);
    tray.on("double-click", showMainWindow);
  } catch (error) {
    log(`No se pudo crear la bandeja: ${error.message}`);
  }
}

function waitForChildExit(child, timeoutMs = 4_000) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      try {
        child.kill("SIGKILL");
      } catch {
        // ya estaba cerrado
      }
      resolve();
    }, timeoutMs);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

async function stopServerForRestore() {
  shuttingDown = true;
  if (!serverChild) return;
  if (process.platform === "win32") {
    try {
      spawn(
        process.env.ComSpec || "cmd.exe",
        ["/d", "/s", "/c", `taskkill /PID ${serverChild.pid} /T /F`],
        { windowsHide: true, stdio: "ignore" },
      );
    } catch {
      // se intenta matar también con kill
    }
  }
  try {
    serverChild.kill();
  } catch {
    // ya estaba cerrado
  }
  await waitForChildExit(serverChild);
}

async function restoreBackup(name) {
  try {
    if (typeof name !== "string" || !/^oryon-backup-[A-Za-z0-9._-]+\.db$/.test(name)) {
      return { ok: false, error: "Nombre de copia no válido." };
    }
    const candidate = path.join(backupsDir(), name);
    if (path.dirname(candidate) !== backupsDir() || !fs.existsSync(candidate)) {
      return { ok: false, error: "La copia de seguridad no existe." };
    }
    if (!currentDbPath || !fs.existsSync(currentDbPath)) {
      return { ok: false, error: "No encuentro la base de datos actual." };
    }

    const options = {
      type: "warning",
      buttons: ["Restaurar y reiniciar", "Cancelar"],
      defaultId: 1,
      cancelId: 1,
      title: "Restaurar copia de seguridad",
      message: `Se reemplazará la base actual por ${name}.`,
      detail:
        "La app se cerrará, guardará una copia de emergencia de la base actual y se reiniciará con la copia elegida. No se puede deshacer desde fuera.",
    };
    const result = mainWindow
      ? await dialog.showMessageBox(mainWindow, options)
      : await dialog.showMessageBox(options);
    if (result.response !== 0) return { ok: false, cancelled: true };

    fs.mkdirSync(backupsDir(), { recursive: true });
    const emergency = path.join(
      backupsDir(),
      `oryon-before-restore-${Date.now()}.db`,
    );
    fs.copyFileSync(currentDbPath, emergency);
    await stopServerForRestore();

    try {
      fs.copyFileSync(candidate, currentDbPath);
      for (const suffix of ["-wal", "-shm"]) {
        try {
          fs.rmSync(`${currentDbPath}${suffix}`, { force: true });
        } catch {
          // no existen
        }
      }
      log(`Base restaurada desde ${candidate}. Copia previa: ${emergency}`);
      app.relaunch();
      app.exit(0);
      return { ok: true, relaunching: true };
    } catch (error) {
      // Si falla la restauración, al menos vuelve a la base anterior.
      try {
        fs.copyFileSync(emergency, currentDbPath);
      } catch {
        // queda el informe de error
      }
      writeCrash("restore-backup", {
        message: error.message,
        backup: candidate,
      });
      app.relaunch();
      app.exit(1);
      return { ok: false, error: "No se pudo restaurar la copia." };
    }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Error desconocido.",
    };
  }
}

/** Token compartido entre el servidor y el puente local de MT5. */
function bridgeToken() {
  const config = readConfig();
  if (typeof config.bridgeToken === "string" && config.bridgeToken.length >= 32) {
    return config.bridgeToken;
  }
  const token = crypto.randomBytes(32).toString("hex");
  writeConfig({ ...config, bridgeToken: token });
  return token;
}

/** Token compartido con la web para mandar órdenes a este PC. */
function runnerSettings() {
  const config = readConfig();
  const url = (
    process.env.ORYON_RUNNER_URL ||
    config.runnerUrl ||
    "https://oryon-six.vercel.app"
  ).replace(/\/+$/, "");

  // El token llega del emparejamiento con la web (runner.json). No se genera
  // uno al azar aquí: nunca coincidiría con el que espera la web.
  const token = process.env.ORYON_RUNNER_TOKEN || config.runnerToken || "";

  return { url, token };
}

/**
 * IA opcional para leer fotos y mensajes raros.
 *
 * El paquete no lleva .env: lo que se configure aquí (config.json) se pasa al
 * servidor. Para el proveedor local no hace falta clave.
 */
function aiSettings() {
  const config = readConfig();
  return {
    baseUrl: process.env.ORYON_AI_BASE_URL || config.aiBaseUrl || "",
    model: process.env.ORYON_AI_MODEL || config.aiModel || "",
    key: process.env.ORYON_AI_API_KEY || config.aiKey || "",
  };
}

/** Datos legales opcionales para la app de escritorio (config.json → legal). */
function legalSettings() {
  const config = readConfig();
  const legal =
    config.legal && typeof config.legal === "object" ? config.legal : {};
  const map = {
    ORYON_LEGAL_NAME: legal.name,
    ORYON_LEGAL_TRADE_NAME: legal.tradeName,
    ORYON_LEGAL_ADDRESS: legal.address,
    ORYON_LEGAL_COUNTRY: legal.country,
    ORYON_LEGAL_EMAIL: legal.email,
    ORYON_LEGAL_VAT_ID: legal.vatId,
    ORYON_LEGAL_REGISTRY: legal.registry,
    ORYON_LEGAL_JURISDICTION: legal.jurisdiction,
    ORYON_LEGAL_HOSTING: legal.hosting,
    ORYON_LEGAL_DPO_EMAIL: legal.dpoEmail,
  };
  const out = {};
  for (const [key, value] of Object.entries(map)) {
    if (typeof value === "string" && value.trim()) out[key] = value.trim();
  }
  return out;
}

/** La base vive en datos de usuario, nunca en Archivos de programa. */
function prepareDatabase() {
  const target = path.join(dataDir(), "oryon.db");
  if (!fs.existsSync(target)) {
    const template = path.join(APP_DIR, "prisma", "template.db");
    if (!fs.existsSync(template)) {
      throw new Error(
        "Falta la base inicial del paquete. Reinstala Oryon o vuelve a compilarlo.",
      );
    }
    fs.mkdirSync(dataDir(), { recursive: true });
    fs.copyFileSync(template, target);
    log(`Base creada en ${target}`);
  }
  return target;
}

function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function waitForServer(url, timeoutMs = 90_000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const request = http.get(url, (response) => {
        response.resume();
        if (response.statusCode && response.statusCode < 500) {
          resolve();
          return;
        }
        retry();
      });
      request.on("error", retry);
      request.setTimeout(2_000, () => request.destroy());
    };
    const retry = () => {
      if (Date.now() > deadline) {
        reject(new Error("El servidor de Oryon no ha arrancado a tiempo."));
        return;
      }
      setTimeout(attempt, 300);
    };
    attempt();
  });
}

function pipeLogs(child, name) {
  const write = (chunk) => {
    const text = chunk.toString().trimEnd();
    if (text) log(`${name}: ${text}`);
  };
  child.stdout?.on("data", write);
  child.stderr?.on("data", write);
}

function startServer({ port, dbPath, token, bridgePort, runner, ai, autologinToken }) {
  const entry = path.join(APP_DIR, "server.js");
  if (!fs.existsSync(entry)) {
    throw new Error(
      "No encuentro el servidor compilado. Ejecuta `npm run desktop:build`.",
    );
  }

  const bridgeUrl = `http://127.0.0.1:${bridgePort}`;

  const child = spawn(process.execPath, [entry], {
    cwd: APP_DIR,
    windowsHide: true,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      NODE_ENV: "production",
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
      // Ruta absoluta con barras normales: Prisma la acepta en Windows.
      DATABASE_URL: `file:${dbPath.replace(/\\/g, "/")}`,
      ORYON_APP_URL: `http://127.0.0.1:${port}`,
      ORYON_COOKIE_SECURE: "false",
      // La app es de un solo usuario: se registra la primera cuenta y se cierra.
      ORYON_SINGLE_USER: "true",
      // Misma fase que la web: en beta no se aplican los límites de plan (no
      // hay forma de ampliarlos). Al abrir el cobro, define ORYON_BETA_MODE=0
      // en el entorno o cambia este valor.
      ORYON_BETA_MODE: process.env.ORYON_BETA_MODE ?? "1",
      // Y al abrir, la sesión de esa cuenta se crea sola (sin pantalla de login).
      ORYON_DESKTOP_AUTOLOGIN: "true",
      // Token efímero: solo esta ventana puede pedir el auto-login.
      ORYON_DESKTOP_AUTOLOGIN_TOKEN: autologinToken,
      ORYON_BRIDGE_TOKEN: token,
      ORYON_BRIDGE_URL: bridgeUrl,
      // Control remoto desde la web: este PC pregunta qué ejecutar.
      ORYON_RUNNER_URL: runner.url,
      ORYON_RUNNER_TOKEN: runner.token,
      ORYON_DATA_DIR: dataDir(),
      // La distribución actual es beta gratuita: nunca cobrar desde la app.
      ORYON_BETA_MODE: "1",
      ...legalSettings(),
      ...(ai.baseUrl ? { ORYON_AI_BASE_URL: ai.baseUrl } : {}),
      ...(ai.model ? { ORYON_AI_MODEL: ai.model } : {}),
      ...(ai.key ? { ORYON_AI_API_KEY: ai.key } : {}),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  pipeLogs(child, "server");
  children.push(child);
  serverChild = child;
  log(`Servidor en 127.0.0.1:${port} (base ${dbPath})`);

  child.on("exit", (code) => {
    if (serverChild === child) serverChild = null;
    log(`Servidor terminado con código ${code}`);
    if (!shuttingDown && code !== 0) {
      showNativeNotification({
        title: "Oryon se ha detenido",
        body: "El servidor local ha terminado. Revisa el registro para ver el detalle.",
      });
      writeCrash("server-exit", { code });
      dialog.showErrorBox(
        "Oryon se ha detenido",
        `El servidor local ha terminado (código ${code}). Revisa el registro:\n${logPath()}`,
      );
      app.quit();
    }
  });

  return child;
}

/**
 * Supervisión del puente de MT5.
 *
 * El puente es un proceso Python aparte: puede caerse si el terminal se
 * reinicia o si Python falla. Lo relanzamos solos y, además, comprobamos su
 * salud cada 15 s. Usamos un puerto libre por arranque para que un puente
 * viejo de otra sesión no bloquee el actual.
 */
let bridgeScript = "";
let bridgeTokenValue = "";
let bridgePortValue = 0;
let bridgeChild = null;
let bridgeRestartTimer = null;
let bridgeWatchdog = null;
let bridgeAttempt = 0;
let bridgeHealthFailures = 0;

// Proxy local de IA (Copilot/Ollama). Se arranca solo si la configuración
// apunta a localhost:4141 y no hay una clave de un proveedor externo.
const AI_PROXY_PORT = 4141;
let aiChild = null;
let aiRestartTimer = null;
let aiAttempts = 0;

function bridgeHealth() {
  return new Promise((resolve) => {
    const request = http.get(
      {
        host: "127.0.0.1",
        port: bridgePortValue,
        path: "/health",
        headers: { "x-oryon-token": bridgeTokenValue },
        timeout: 5_000,
      },
      (response) => {
        response.resume();
        resolve(response.statusCode === 200);
      },
    );
    request.on("error", () => resolve(false));
    request.on("timeout", () => {
      request.destroy();
      resolve(false);
    });
  });
}

/** Arranca y vigila el puente de MT5 con Python, si está instalado. */
function startBridge(token, port) {
  if (process.env.ORYON_DESKTOP_BRIDGE === "0") return;

  const script = path.join(APP_DIR, "bridge", "oryon_mt5_bridge.py");
  if (!fs.existsSync(script)) {
    log("Sin puente de MT5 en el paquete.");
    return;
  }

  bridgeScript = script;
  bridgeTokenValue = token;
  bridgePortValue = port;

  spawnBridge();

  if (bridgeWatchdog) clearInterval(bridgeWatchdog);
  bridgeWatchdog = setInterval(async () => {
    if (shuttingDown || !bridgePortValue) return;
    const ok = await bridgeHealth();
    if (ok) {
      bridgeHealthFailures = 0;
      return;
    }
    bridgeHealthFailures += 1;
    log(`Puente de MT5 sin responder (${bridgeHealthFailures}/4).`);
    if (bridgeHealthFailures >= 4) {
      bridgeHealthFailures = 0;
      log("Reiniciando el puente de MT5 por salud.");
      spawnBridge();
    }
  }, 15_000);
  bridgeWatchdog.unref?.();
}

function spawnBridge() {
  if (shuttingDown || !bridgeScript || !bridgeTokenValue || !bridgePortValue) {
    return;
  }

  if (bridgeChild && !bridgeChild.killed) {
    try {
      bridgeChild.kill();
    } catch {
      // ya estaba cerrado
    }
  }

  const candidates = process.env.ORYON_PYTHON
    ? [[process.env.ORYON_PYTHON, [bridgeScript]]]
    : [
        ["python", [bridgeScript]],
        ["py", ["-3", bridgeScript]],
      ];
  const [command, args] = candidates[bridgeAttempt % candidates.length];
  bridgeAttempt += 1;

  const child = spawn(command, args, {
    cwd: APP_DIR,
    windowsHide: true,
    env: {
      ...process.env,
      ORYON_BRIDGE_PORT: String(bridgePortValue),
      ORYON_BRIDGE_TOKEN: bridgeTokenValue,
      // El puente vigila este PID y se cierra solo si Oryon desaparece.
      ORYON_BRIDGE_PARENT_PID: String(process.pid),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  bridgeChild = child;

  let started = false;
  child.on("spawn", () => {
    started = true;
    log(
      `Puente de MT5 arrancado con ${command} en 127.0.0.1:${bridgePortValue}`,
    );
  });
  child.on("error", () => {
    if (!started) scheduleBridgeRestart();
  });
  child.on("exit", (code) => {
    log(`Puente de MT5 terminado con código ${code}`);
    if (bridgeChild === child) bridgeChild = null;
    scheduleBridgeRestart();
  });
  pipeLogs(child, "mt5");
  children.push(child);
}

function scheduleBridgeRestart() {
  if (shuttingDown || bridgeRestartTimer) return;
  bridgeRestartTimer = setTimeout(() => {
    bridgeRestartTimer = null;
    if (shuttingDown) return;
    log("Relanzando el puente de MT5.");
    spawnBridge();
  }, 4_000);
  bridgeRestartTimer.unref?.();
}

function portOpen(host, port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    const done = (ok) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(1_200);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
}

/**
 * Arranca el proxy local de IA si la app está configurada contra
 * `localhost:4141` y no hay una clave de proveedor externo.
 */
async function startAiProxy(ai) {
  if (!ai.baseUrl || ai.key) return;

  let base;
  try {
    base = new URL(ai.baseUrl);
  } catch {
    log(`URL de IA no válida: ${ai.baseUrl}`);
    return;
  }

  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(base.hostname);
  if (!local) return;

  const port = Number(
    base.port || (base.protocol === "https:" ? 443 : 80),
  );
  if (port !== AI_PROXY_PORT) {
    log(`IA local en el puerto ${port}; no se arranca el proxy automáticamente.`);
    return;
  }

  if (await portOpen("127.0.0.1", AI_PROXY_PORT)) {
    log(`Proxy de IA ya disponible en 127.0.0.1:${AI_PROXY_PORT}.`);
    return;
  }

  spawnAiProxy();
}

function spawnAiProxy() {
  if (shuttingDown || aiChild) return;

  const isWindows = process.platform === "win32";
  const command = isWindows ? process.env.ComSpec || "cmd.exe" : "npx";
  const args = isWindows
    ? [
        "/d",
        "/s",
        "/c",
        "npx --yes copilot-api-node20@latest start --no-error-reporting",
      ]
    : ["--yes", "copilot-api-node20@latest", "start", "--no-error-reporting"];

  const child = spawn(command, args, {
    cwd: dataDir(),
    windowsHide: true,
    env: { ...process.env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  aiChild = child;

  child.on("spawn", () => {
    log(`Proxy de IA arrancado en 127.0.0.1:${AI_PROXY_PORT}.`);
  });
  child.on("error", (error) => {
    log(`No se pudo arrancar el proxy de IA: ${error.message}`);
    if (aiChild === child) aiChild = null;
    scheduleAiRestart();
  });
  child.on("exit", (code) => {
    log(`Proxy de IA terminado con código ${code}`);
    if (aiChild === child) aiChild = null;
    scheduleAiRestart();
  });
  pipeLogs(child, "ai");
  children.push(child);
}

function scheduleAiRestart() {
  if (shuttingDown || aiRestartTimer || aiAttempts >= 5) return;
  aiAttempts += 1;
  aiRestartTimer = setTimeout(async () => {
    aiRestartTimer = null;
    if (shuttingDown) return;
    // Si el proxy sigue escuchando, el proceso que cerró era solo el wrapper
    // de npx: no hay que arrancar una segunda instancia.
    if (await portOpen("127.0.0.1", AI_PROXY_PORT)) {
      log(`El proxy de IA sigue disponible en 127.0.0.1:${AI_PROXY_PORT}.`);
      return;
    }
    log("Relanzando el proxy de IA.");
    spawnAiProxy();
  }, 15_000);
  aiRestartTimer.unref?.();
}

async function createWindow(url) {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: "#f5f1e8",
    title: "Oryon",
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: app.isPackaged
        ? path.join(
            process.resourcesPath,
            "app.asar.unpacked",
            "desktop",
            "preload.cjs",
          )
        : path.join(__dirname, "preload.cjs"),
    },
  });

  mainWindow.once("ready-to-show", () => mainWindow.show());

  mainWindow.on("close", (event) => {
    if (shuttingDown || !desktopSettings().closeToTray) return;
    event.preventDefault();
    mainWindow.hide();
    if (!trayHintShown) {
      trayHintShown = true;
      showNativeNotification({
        title: "Oryon sigue en la bandeja",
        body: "Puedes abrirlo desde el icono de la bandeja o salir del todo desde su menú.",
      });
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  mainWindow.on("unresponsive", () => {
    writeCrash("window-unresponsive", { url: currentAppUrl });
    showNativeNotification({
      title: "Oryon no responde",
      body: "La ventana está tardando en responder. Puedes cerrarla y volver a abrirla.",
    });
  });

  mainWindow.webContents.on("render-process-gone", (_event, details) => {
    writeCrash("render-process-gone", details);
    showNativeNotification({
      title: "La ventana de Oryon se ha cerrado",
      body: "Se ha guardado un informe de fallo. La app intentará recargar la ventana.",
    });
    setTimeout(() => {
      try {
        mainWindow?.reload();
      } catch {
        // si la ventana ya no existe, se queda cerrada
      }
    }, 1_000).unref?.();
  });

  // Nada de navegar fuera de la app: los enlaces externos van al navegador.
  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    shell.openExternal(target);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, target) => {
    if (!target.startsWith("http://127.0.0.1:")) {
      event.preventDefault();
      shell.openExternal(target);
    }
  });

  await mainWindow.loadURL(url);
}

/**
 * Actualizaciones con electron-updater, servidas desde nuestra propia web.
 *
 * `latest.yml` y el instalador viven en https://oryon-six.vercel.app/downloads
 * (el .exe en Vercel Blob). La app avisa a la interfaz del estado para que
 * /cuenta muestre la versión instalada, si hay una nueva y el progreso.
 */
const UPDATE_BASE = (
  process.env.ORYON_DESKTOP_UPDATE_BASE ||
  "https://oryon-six.vercel.app/downloads"
).replace(/\/$/, "");

const updateStatus = {
  status: "idle",
  currentVersion: app.getVersion(),
  latestVersion: null,
  percent: null,
  error: null,
  checkedAt: null,
};

function updateState() {
  return { ...updateStatus };
}

function emitUpdateState(patch) {
  Object.assign(updateStatus, patch);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("oryon:update-status", updateState());
  }
}

function updateErrorMessage(error) {
  const raw = String(error?.message ?? error ?? "");
  // electron-updater incluye cabeceras y cookies en el mensaje: no deben
  // acabar en oryon.log.
  return raw
    .split(/\n\s*Headers:/i)[0]
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}

function setupAutoUpdate() {
  if (!app.isPackaged || IS_DEV_URL) {
    emitUpdateState({ status: "unsupported" });
    return;
  }

  try {
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    // La fuente es nuestro dominio; el yml apunta al .exe en Vercel Blob.
    autoUpdater.setFeedURL({ provider: "generic", url: UPDATE_BASE });

    autoUpdater.on("checking-for-update", () => {
      emitUpdateState({ status: "checking", error: null });
    });
    autoUpdater.on("update-available", (info) => {
      log(`[update] disponible ${info.version}`);
      emitUpdateState({
        status: "downloading",
        latestVersion: info.version,
        percent: 0,
        error: null,
      });
      showNativeNotification({
        title: "Actualización disponible",
        body: `Oryon ${info.version} se está descargando en segundo plano.`,
      });
    });
    autoUpdater.on("update-not-available", (info) => {
      log(`[update] al día (${info?.version ?? updateStatus.currentVersion})`);
      emitUpdateState({
        status: "current",
        latestVersion: info?.version ?? updateStatus.currentVersion,
        percent: null,
        error: null,
        checkedAt: Date.now(),
      });
    });
    autoUpdater.on("download-progress", (progress) => {
      emitUpdateState({
        status: "downloading",
        percent: Math.max(0, Math.min(100, Math.round(progress.percent || 0))),
      });
    });
    autoUpdater.on("update-downloaded", async (info) => {
      log(`[update] descargada ${info.version}`);
      emitUpdateState({
        status: "ready",
        latestVersion: info.version,
        percent: 100,
        error: null,
        checkedAt: Date.now(),
      });
      showNativeNotification({
        title: "Actualización lista",
        body: `Oryon ${info.version} se instalará al reiniciar.`,
      });
      const options = {
        type: "info",
        buttons: ["Reiniciar ahora", "Más tarde"],
        defaultId: 0,
        cancelId: 1,
        title: "Actualización lista",
        message: `Oryon ${info.version} está listo.`,
        detail:
          "Reinicia para aplicar la actualización. Si eliges más tarde, se instalará al cerrar la app.",
      };

      const result = mainWindow
        ? await dialog.showMessageBox(mainWindow, options)
        : await dialog.showMessageBox(options);

      if (result.response === 0) autoUpdater.quitAndInstall(true, true);
    });
    autoUpdater.on("error", (error) => {
      const message = updateErrorMessage(error);
      log(`[update] error: ${message}`);
      emitUpdateState({ status: "error", error: message });
    });

    const timer = setTimeout(() => {
      if (!app.isPackaged) return;
      autoUpdater
        .checkForUpdates()
        .catch((error) => log(`[update] check: ${updateErrorMessage(error)}`));
    }, 12_000);
    timer.unref?.();
  } catch (error) {
    log(`[update] no se pudo configurar: ${error.message}`);
    emitUpdateState({ status: "error", error: updateErrorMessage(error) });
  }
}

async function checkForUpdatesNow() {
  if (!app.isPackaged || IS_DEV_URL) {
    emitUpdateState({ status: "unsupported" });
    return updateState();
  }
  if (updateStatus.status === "downloading" || updateStatus.status === "ready") {
    return updateState();
  }
  emitUpdateState({ status: "checking", error: null });
  try {
    await autoUpdater.checkForUpdates();
  } catch (error) {
    const message = updateErrorMessage(error);
    log(`[update] check manual: ${message}`);
    emitUpdateState({ status: "error", error: message });
  }
  return updateState();
}

async function boot() {
  const token = bridgeToken();

  if (IS_DEV_URL) {
    log(`Modo desarrollo contra ${DEV_URL}`);
    currentAppUrl = DEV_URL;
    await createWindow(DEV_URL);
    return;
  }

  const dbPath = prepareDatabase();
  try {
    upgradeDatabase(dbPath, path.join(APP_DIR, "prisma", "template.db"));
    log("Esquema SQLite comprobado y actualizado.");
  } catch (error) {
    writeCrash("schema-upgrade", {
      message: error.message,
      stack: String(error.stack || "").slice(0, 8_000),
    });
    throw new Error(
      `No se pudo actualizar la base de datos local: ${error.message}`,
    );
  }
  const port = await findFreePort();
  currentDbPath = dbPath;
  currentAppUrl = `http://127.0.0.1:${port}`;
  // Puerto propio del puente en cada arranque: un proceso viejo no lo bloquea.
  const bridgePort = await findFreePort();
  const ai = aiSettings();
  const autologinToken = crypto.randomBytes(32).toString("hex");
  startServer({
    port,
    dbPath,
    token,
    bridgePort,
    runner: runnerSettings(),
    ai,
    autologinToken,
  });
  await waitForServer(`http://127.0.0.1:${port}/`);
  startBridge(token, bridgePort);
  void startAiProxy(ai);
  // Entra directo con la única cuenta de la instalación; si aún no existe,
  // la ruta lleva al registro de la primera cuenta. El token efímero evita
  // que otro proceso local pueda reutilizar esta ruta.
  await createWindow(
    `http://127.0.0.1:${port}/api/auth/desktop?next=/&token=${encodeURIComponent(autologinToken)}`,
  );
}

ipcMain.handle("oryon:get-settings", () => desktopSettings());

ipcMain.handle("oryon:set-settings", (_event, patch) => {
  const settings = updateDesktopSettings(
    patch && typeof patch === "object" ? patch : {},
  );
  return settings;
});

ipcMain.handle("oryon:notify", (_event, input) => {
  const payload = input && typeof input === "object" ? input : {};
  return showNativeNotification({
    title: typeof payload.title === "string" ? payload.title : "Oryon",
    body: typeof payload.body === "string" ? payload.body : "",
    silent: payload.silent === true,
  });
});

ipcMain.handle("oryon:restore-backup", (_event, name) => restoreBackup(name));
ipcMain.handle("oryon:open-data-dir", () => shell.openPath(dataDir()));
ipcMain.handle("oryon:open-logs", () => shell.openPath(logPath()));
ipcMain.handle("oryon:relaunch", () => {
  app.relaunch();
  app.exit(0);
});

ipcMain.handle("oryon:update-state", () => updateState());
ipcMain.handle("oryon:check-updates", () => checkForUpdatesNow());
ipcMain.handle("oryon:install-update", () => {
  if (updateStatus.status !== "ready") return false;
  setImmediate(() => autoUpdater.quitAndInstall(true, true));
  return true;
});

app.on("child-process-gone", (_event, details) => {
  writeCrash("child-process-gone", details);
});

if (process.defaultApp) {
  if (process.argv.length >= 2) {
    app.setAsDefaultProtocolClient("oryon", process.execPath, [
      path.resolve(process.argv[1]),
    ]);
  }
} else {
  app.setAsDefaultProtocolClient("oryon");
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", (_event, commandLine) => {
    const route = protocolRoute(
      commandLine.find((arg) => arg.startsWith("oryon://")) ?? "",
    );
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
      if (route && currentAppUrl) {
        void mainWindow.loadURL(`${currentAppUrl}${route}`);
      }
    } else if (route) {
      pendingRoute = route;
    }
  });

  app.whenReady().then(async () => {
    // Sin menú nativo: la ventana muestra solo la interfaz de Oryon.
    Menu.setApplicationMenu(null);
    setupTray();
    applyLoginItem();
    try {
      await boot();
      setupAutoUpdate();
      if (pendingRoute && currentAppUrl && mainWindow) {
        const route = pendingRoute;
        pendingRoute = "";
        await mainWindow.loadURL(`${currentAppUrl}${route}`);
      }
    } catch (error) {
      log(`Error de arranque: ${error.stack || error.message}`);
      writeCrash("boot", {
        message: error.message,
        stack: String(error.stack || "").slice(0, 8_000),
      });
      showNativeNotification({
        title: "No se pudo iniciar Oryon",
        body: "Revisa el registro de la app para ver el detalle.",
      });
      dialog.showErrorBox(
        "No se pudo iniciar Oryon",
        `${error.message}\n\nRegistro: ${logPath()}`,
      );
      app.quit();
    }
  });

  app.on("activate", showMainWindow);

  app.on("window-all-closed", () => {
    if (!desktopSettings().closeToTray || !tray) app.quit();
  });

  app.on("before-quit", () => {
    shuttingDown = true;
    // En Windows `npx` arranca un cmd que a su vez lanza node. Hay que matar
    // el árbol completo para no dejar el proxy de IA huérfano.
    if (aiChild && process.platform === "win32") {
      try {
        spawn(
          process.env.ComSpec || "cmd.exe",
          ["/d", "/s", "/c", `taskkill /PID ${aiChild.pid} /T /F`],
          { windowsHide: true, stdio: "ignore" },
        );
      } catch {
        // se intenta cerrar también en el bucle de abajo
      }
    }
    for (const child of children) {
      try {
        child.kill();
      } catch {
        // ya estaba cerrado
      }
    }
  });
}
