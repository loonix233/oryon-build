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
const { app, BrowserWindow, Menu, dialog, shell } = require("electron");
const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");

const APP_DIR = path.join(__dirname, "app");
const DEV_URL = process.env.ORYON_DESKTOP_URL || "";
const IS_DEV_URL = DEV_URL.length > 0;

// Nombre y carpeta de datos estables, aunque el paquete se llame oryon-build.
app.setName("Oryon");
app.setPath("userData", path.join(app.getPath("appData"), "Oryon"));

/** @type {import("node:child_process").ChildProcess[]} */
const children = [];
let mainWindow = null;
let shuttingDown = false;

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

function startServer({ port, dbPath, token, bridgePort, runner, ai }) {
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
      // Y al abrir, la sesión de esa cuenta se crea sola (sin pantalla de login).
      ORYON_DESKTOP_AUTOLOGIN: "true",
      ORYON_BRIDGE_TOKEN: token,
      ORYON_BRIDGE_URL: bridgeUrl,
      // Control remoto desde la web: este PC pregunta qué ejecutar.
      ORYON_RUNNER_URL: runner.url,
      ORYON_RUNNER_TOKEN: runner.token,
      ORYON_DATA_DIR: dataDir(),
      ...(ai.baseUrl ? { ORYON_AI_BASE_URL: ai.baseUrl } : {}),
      ...(ai.model ? { ORYON_AI_MODEL: ai.model } : {}),
      ...(ai.key ? { ORYON_AI_API_KEY: ai.key } : {}),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  pipeLogs(child, "server");
  children.push(child);
  log(`Servidor en 127.0.0.1:${port} (base ${dbPath})`);

  child.on("exit", (code) => {
    log(`Servidor terminado con código ${code}`);
    if (!shuttingDown && code !== 0) {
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

function buildMenu() {
  const template = [
    {
      label: "Oryon",
      submenu: [
        {
          label: "Abrir carpeta de datos",
          click: () => shell.openPath(dataDir()),
        },
        { type: "separator" },
        {
          label: "Abrir registro",
          click: () => shell.openPath(logPath()),
        },
        { type: "separator" },
        { role: "quit", label: "Salir" },
      ],
    },
    {
      label: "Ver",
      submenu: [
        { role: "reload", label: "Recargar" },
        { role: "forceReload", label: "Forzar recarga" },
        { role: "toggleDevTools", label: "Herramientas de desarrollo" },
        { type: "separator" },
        { role: "resetZoom", label: "Zoom normal" },
        { role: "zoomIn", label: "Acercar" },
        { role: "zoomOut", label: "Alejar" },
        { type: "separator" },
        { role: "togglefullscreen", label: "Pantalla completa" },
      ],
    },
    {
      label: "Ayuda",
      submenu: [
        {
          label: "Acerca de Oryon",
          click: () =>
            dialog.showMessageBox({
              type: "info",
              title: "Oryon",
              message: `Oryon ${app.getVersion()}`,
              detail:
                "Constructor de estrategias, backtest y ejecución local con MetaTrader 5.\n\nTodo corre en este PC. La ejecución en vivo se detiene al cerrar la app.",
            }),
        },
        {
          label: "Abrir carpeta de datos",
          click: () => shell.openPath(dataDir()),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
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
    },
  });

  mainWindow.once("ready-to-show", () => mainWindow.show());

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

async function boot() {
  const token = bridgeToken();

  if (IS_DEV_URL) {
    log(`Modo desarrollo contra ${DEV_URL}`);
    await createWindow(DEV_URL);
    return;
  }

  const dbPath = prepareDatabase();
  const port = await findFreePort();
  // Puerto propio del puente en cada arranque: un proceso viejo no lo bloquea.
  const bridgePort = await findFreePort();
  startServer({
    port,
    dbPath,
    token,
    bridgePort,
    runner: runnerSettings(),
    ai: aiSettings(),
  });
  await waitForServer(`http://127.0.0.1:${port}/`);
  startBridge(token, bridgePort);
  // Entra directo con la única cuenta de la instalación; si aún no existe,
  // la ruta lleva al registro de la primera cuenta.
  await createWindow(`http://127.0.0.1:${port}/api/auth/desktop?next=/`);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    buildMenu();
    try {
      await boot();
    } catch (error) {
      log(`Error de arranque: ${error.stack || error.message}`);
      dialog.showErrorBox(
        "No se pudo iniciar Oryon",
        `${error.message}\n\nRegistro: ${logPath()}`,
      );
      app.quit();
    }
  });

  app.on("window-all-closed", () => app.quit());

  app.on("before-quit", () => {
    shuttingDown = true;
    for (const child of children) {
      try {
        child.kill();
      } catch {
        // ya estaba cerrado
      }
    }
  });
}
