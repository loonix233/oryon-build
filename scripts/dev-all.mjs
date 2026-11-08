/**
 * Arranca el servidor Next (API + producto) y la oficina 3D de Vite a la vez.
 * Uso: `npm run dev:all`
 */
import { spawn } from "node:child_process";

const isWindows = process.platform === "win32";
const npm = isWindows ? "npm.cmd" : "npm";

const children = [];

function run(args, name) {
  const child = spawn(npm, args, {
    stdio: "inherit",
    env: process.env,
    shell: isWindows,
  });
  child.on("exit", (code) => {
    console.log(`[dev:all] ${name} terminó con código ${code ?? "?"}.`);
    shutdown();
  });
  children.push(child);
  return child;
}

let stopping = false;
function shutdown() {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.killed) child.kill();
  }
}

process.on("SIGINT", () => {
  shutdown();
  process.exit(0);
});
process.on("SIGTERM", () => {
  shutdown();
  process.exit(0);
});

console.log("[dev:all] Next en http://localhost:3000");
console.log("[dev:all] Oficina 3D en http://localhost:3001");
console.log("[dev:all] Ctrl+C para parar ambos.");

run(["run", "dev"], "next");
run(["--prefix", "virtual-office", "run", "dev"], "office");
