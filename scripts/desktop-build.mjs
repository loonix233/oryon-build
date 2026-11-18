/**
 * Compila Oryon como aplicación de escritorio para Windows.
 *
 * Pasos:
 *  1. Genera el cliente Prisma para SQLite.
 *  2. Compila Next.js en modo `standalone` (servidor + dependencias mínimas).
 *  3. Copia el resultado a `desktop/app`: servidor, estáticos, público, puente
 *     de MT5 y una base vacía (`template.db`) que se copia al primer arranque.
 *
 * Después: `npm run desktop` para abrirlo y `npm run desktop:package` para
 * crear el instalador.
 */
import { execSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  realpathSync,
  rmSync,
  copyFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const appDir = join(root, "desktop", "app");
const standaloneDir = join(root, ".next", "standalone");

function run(command, options = {}) {
  execSync(command, { cwd: root, stdio: "inherit", ...options });
}

function step(text) {
  console.log(`\n=== ${text}`);
}

step("Cliente Prisma para SQLite");
run("npx prisma generate", {
  env: { ...process.env, DATABASE_URL: "file:./dev.db" },
});

// Los triggers que el escritorio aplica al arrancar salen de las migraciones:
// se regeneran aquí para que nunca viajen desfasados respecto al esquema.
run("node scripts/integrity-schema.mjs");

/**
 * Prisma copia el motor a `.prisma/client` con un nombre temporal
 * (`query_engine-windows.dll.node.tmp<pid>`). Si un generate anterior se cortó,
 * esos restos se quedan y acaban dentro del instalador: 20 MB cada uno.
 */
function dropStaleEngines(clientDir) {
  if (!existsSync(clientDir)) return;
  for (const name of readdirSync(clientDir)) {
    if (name.includes(".tmp")) rmSync(join(clientDir, name), { force: true });
  }
  const kept = readdirSync(clientDir).filter((name) =>
    name.startsWith("query_engine-windows.dll.node"),
  ).length;
  if (kept > 1) {
    throw new Error(
      `Hay ${kept} motores de Prisma en ${clientDir}: limpia node_modules/.prisma.`,
    );
  }
}

dropStaleEngines(join(root, "node_modules", ".prisma", "client"));

/**
 * Next deja en `.next/node_modules` copias de los paquetes externalizados con
 * el nombre `<paquete>-<hash>`. Según la máquina, esas entradas son carpetas
 * reales o enlaces/junctions: 7-Zip falla al empaquetar los enlaces y el
 * instalador se queda sin ellas. Aquí se materializan como carpetas normales.
 */
function materializeNextExternals(dir) {
  if (!existsSync(dir)) return;

  const pending = [];
  const walk = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      let stat;
      try {
        stat = lstatSync(full);
      } catch {
        continue;
      }
      if (stat.isSymbolicLink()) {
        pending.push(full);
      } else if (stat.isDirectory()) {
        walk(full);
      }
    }
  };
  walk(dir);

  for (const link of pending) {
    const relative = link.slice(dir.length + 1);
    let target = "";
    try {
      target = realpathSync(link);
    } catch {
      target = "";
    }

    if (!target || !existsSync(target)) {
      // Enlace roto: se reconstruye desde node_modules quitando el hash.
      const name = relative.replace(/-[0-9a-f]{8,}$/, "");
      target = join(appDir, "node_modules", ...name.split(/[\\/]/));
    }

    if (!existsSync(target)) {
      throw new Error(
        `Next dejó un enlace roto en .next/node_modules (${relative}) y no encuentro su paquete.`,
      );
    }

    rmSync(link, { recursive: true, force: true });
    cpSync(target, link, { recursive: true, dereference: true });
    console.log(`Copia real de ${relative}`);
  }
}

step("Next.js en modo standalone");
rmSync(appDir, { recursive: true, force: true });
rmSync(join(root, ".next"), { recursive: true, force: true });
// Turbopack recorre el proyecto para Tailwind. Los instaladores antiguos de
// `desktop/dist` agotan los descriptores de Windows (os error 1450), así que se
// retiran antes de compilar; electron-builder los vuelve a crear al empaquetar.
rmSync(join(root, "desktop", "dist"), { recursive: true, force: true });
run("npx next build", {
  env: {
    ...process.env,
    ORYON_DESKTOP_BUILD: "1",
    ORYON_SINGLE_USER: "true",
    ORYON_DESKTOP_AUTOLOGIN: "true",
  },
});

if (!existsSync(join(standaloneDir, "server.js"))) {
  throw new Error(
    "Next.js no generó .next/standalone. Revisa next.config.ts (output: standalone).",
  );
}

step("Copiando servidor, estáticos y recursos");
mkdirSync(appDir, { recursive: true });
cpSync(standaloneDir, appDir, { recursive: true });
dropStaleEngines(join(appDir, "node_modules", ".prisma", "client"));
materializeNextExternals(join(appDir, ".next", "node_modules"));

for (const [from, to] of [
  [join(root, ".next", "static"), join(appDir, ".next", "static")],
  [join(root, "public"), join(appDir, "public")],
  [join(root, "bridge"), join(appDir, "bridge")],
]) {
  if (existsSync(from)) {
    cpSync(from, to, { recursive: true });
  }
}

// El motor de Prisma es un binario nativo: asegúrate de que viaja en el paquete.
const engineName = "query_engine-windows.dll.node";
const engineInApp = join(
  appDir,
  "node_modules",
  ".prisma",
  "client",
  engineName,
);
if (!existsSync(engineInApp)) {
  const source = join(root, "node_modules", ".prisma", "client", engineName);
  if (!existsSync(source)) {
    throw new Error("No encuentro el motor SQLite de Prisma. Ejecuta prisma generate.");
  }
  mkdirSync(dirname(engineInApp), { recursive: true });
  copyFileSync(source, engineInApp);
  console.log(`Motor de Prisma copiado: ${engineName}`);
}

step("Base de datos inicial vacía");
const templateDb = join(appDir, "prisma", "template.db");
mkdirSync(join(appDir, "prisma"), { recursive: true });
rmSync(templateDb, { force: true });
run(
  `npx prisma db push --schema prisma/schema.prisma --skip-generate --accept-data-loss`,
  {
    env: {
      ...process.env,
      DATABASE_URL: `file:${templateDb.replace(/\\/g, "/")}`,
    },
  },
);
copyFileSync(join(root, "prisma", "schema.prisma"), join(appDir, "prisma", "schema.prisma"));

// El paquete no debe llevar secretos ni la base real de desarrollo.
for (const name of [".env", ".env.local", ".env.production", "prisma/dev.db"]) {
  rmSync(join(appDir, name), { force: true });
}

console.log(
  "\nListo. `npm run desktop` abre la app; `npm run desktop:package` crea el instalador.",
);
