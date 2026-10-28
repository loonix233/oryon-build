/**
 * Abre Oryon en Electron contra el servidor de desarrollo (`npm run dev`).
 * No compila nada: sirve para ver la ventana y el menú mientras se programa.
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const electronPath = require("electron");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const url = process.env.ORYON_DESKTOP_URL || "http://127.0.0.1:3000";

const child = spawn(electronPath, [root], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, ORYON_DESKTOP_URL: url },
});

child.on("exit", (code) => process.exit(code ?? 0));
