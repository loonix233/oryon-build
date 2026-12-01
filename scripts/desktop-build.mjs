/**
 * Compila Oryon como aplicación de escritorio para Windows.
 *
 * Pasos:
 *  1. Genera el cliente Prisma para SQLite.
 *  2. Compila Next.js en modo `standalone` (servidor + dependencias mínimas).
 *  3. Prepara el Python embebido con MetaTrader5 y numpy para el puente.
 *  4. Copia el resultado a `desktop/app`: servidor, estáticos, público, puente
 *     de MT5, Python y una base vacía (`template.db`) que se copia al primer
 *     arranque.
 *
 * Después: `npm run desktop` para abrirlo y `npm run desktop:package` para
 * crear el instalador.
 */
import { execFileSync, execSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
  copyFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const appDir = join(root, "desktop", "app");
const standaloneDir = join(root, ".next", "standalone");
const bundledPythonDir = join(root, "desktop", "python");

function run(command, options = {}) {
  execSync(command, { cwd: root, stdio: "inherit", ...options });
}

function step(text) {
  console.log(`\n=== ${text}`);
}

/**
 * Python embebido para el puente de MT5.
 *
 * La app no puede depender de que el usuario tenga Python ni de que haya
 * instalado `MetaTrader5` con pip. Se descarga una distribución embebible de
 * Python 3.12, se le añaden los wheels de MetaTrader5 y numpy y se copia dentro
 * del paquete. Así el puente arranca igual en un PC recién formateado, se
 * instale MT5 antes o después de Oryon.
 *
 * Los archivos están fijados por versión y SHA-256: si cambian en el origen,
 * el build falla en vez de empaquetar algo distinto.
 */
const PYTHON_EMBED = {
  url: "https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-amd64.zip",
  sha256: "4acbed6dd1c744b0376e3b1cf57ce906f9dc9e95e68824584c8099a63025a3c3",
};
const PYTHON_WHEELS = [
  {
    name: "MetaTrader5",
    url: "https://files.pythonhosted.org/packages/90/ed/525a69afbc050f5b19342a6ddada4f086e2aa9ef63b987bef5d723f29586/metatrader5-5.0.6231-cp312-cp312-win_amd64.whl",
    sha256: "b94b1f8f52087ae36dfac5f352a96f5d04fe308704d9515f82cf5d1470bc31d4",
  },
  {
    name: "numpy",
    url: "https://files.pythonhosted.org/packages/d1/71/b1ce51834c21020d189332979d38ba7350eb6cd7ca8c8ec424a663b0ca6f/numpy-2.5.5-cp312-cp312-win_amd64.whl",
    sha256: "919eb420662b0b4ba34889df503f3d5329775b0c1d5f7e5f5af4fba8315b1e30",
  },
];

async function downloadVerified(url, dest, expected) {
  const response = await fetch(url, { redirect: "follow" });
  if (!response.ok) {
    throw new Error(`No se pudo descargar ${url}: HTTP ${response.status}.`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  const hash = createHash("sha256").update(buffer).digest("hex");
  if (hash !== expected) {
    throw new Error(
      `SHA-256 inesperado para ${url}.\nEsperado: ${expected}\nObtenido: ${hash}`,
    );
  }
  writeFileSync(dest, buffer);
}

function bundledPythonReady() {
  return (
    existsSync(join(bundledPythonDir, "python.exe")) &&
    existsSync(join(bundledPythonDir, "Lib", "site-packages", "MetaTrader5", "__init__.py")) &&
    existsSync(join(bundledPythonDir, "Lib", "site-packages", "numpy", "__init__.py"))
  );
}

async function ensureBundledPython() {
  step("Python embebido para el puente de MT5");
  if (process.env.ORYON_SKIP_BUNDLED_PYTHON === "1") {
    console.log("Omitido por ORYON_SKIP_BUNDLED_PYTHON=1.");
    return;
  }
  if (bundledPythonReady()) {
    console.log("Ya está descargado en desktop/python.");
    return;
  }

  rmSync(bundledPythonDir, { recursive: true, force: true });
  mkdirSync(bundledPythonDir, { recursive: true });
  const temp = mkdtempSync(join(tmpdir(), "oryon-python-"));
  try {
    const pythonZip = join(temp, "python.zip");
    console.log("Descargando Python 3.12 embebible…");
    await downloadVerified(PYTHON_EMBED.url, pythonZip, PYTHON_EMBED.sha256);
    execFileSync("tar", ["-xf", pythonZip, "-C", bundledPythonDir], {
      stdio: "inherit",
    });

    const sitePackages = join(bundledPythonDir, "Lib", "site-packages");
    mkdirSync(sitePackages, { recursive: true });
    for (const wheel of PYTHON_WHEELS) {
      console.log(`Descargando ${wheel.name}…`);
      const file = join(temp, `${wheel.name}.whl`);
      await downloadVerified(wheel.url, file, wheel.sha256);
      execFileSync("tar", ["-xf", file, "-C", sitePackages], {
        stdio: "inherit",
      });
    }

    // El Python embebible ignora site-packages salvo que se declare aquí.
    writeFileSync(
      join(bundledPythonDir, "python312._pth"),
      ["python312.zip", ".", "Lib\\site-packages", "import site", ""].join(
        "\r\n",
      ),
      "utf8",
    );

    execFileSync(
      join(bundledPythonDir, "python.exe"),
      ["-c", "import MetaTrader5, numpy"],
      { stdio: "inherit" },
    );
    console.log("Python embebido listo.");
  } catch (error) {
    rmSync(bundledPythonDir, { recursive: true, force: true });
    throw new Error(
      `No se pudo preparar el Python embebido. Revisa la conexión o usa ORYON_SKIP_BUNDLED_PYTHON=1 para compilar sin él.\n${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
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
 * (`query_engine-*.node.tmp<pid>`). Si un generate anterior se cortó, esos
 * restos se quedan y acaban dentro del instalador: 20 MB cada uno.
 */
function dropStaleEngines(clientDir) {
  if (!existsSync(clientDir)) return;
  for (const name of readdirSync(clientDir)) {
    if (name.includes(".tmp")) rmSync(join(clientDir, name), { force: true });
  }
}

/**
 * El motor de Prisma es nativo y cambia de nombre según el sistema:
 * Windows usa `query_engine-windows.dll.node`; Linux y macOS usan
 * `libquery_engine-<plataforma>.so.node` / `.dylib.node`.
 */
function engineFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter(
    (name) =>
      !name.includes(".tmp") &&
      (name.startsWith("query_engine-") ||
        name.startsWith("libquery_engine")),
  );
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

await ensureBundledPython();

step("Copiando servidor, estáticos y recursos");
mkdirSync(appDir, { recursive: true });
cpSync(standaloneDir, appDir, { recursive: true });
dropStaleEngines(join(appDir, "node_modules", ".prisma", "client"));
materializeNextExternals(join(appDir, ".next", "node_modules"));

for (const [from, to] of [
  [join(root, ".next", "static"), join(appDir, ".next", "static")],
  [join(root, "public"), join(appDir, "public")],
  [join(root, "bridge"), join(appDir, "bridge")],
  [bundledPythonDir, join(appDir, "python")],
]) {
  if (existsSync(from)) {
    cpSync(from, to, { recursive: true });
  }
}

// El motor de Prisma es un binario nativo: asegúrate de que viaja en el paquete.
const appClientDir = join(appDir, "node_modules", ".prisma", "client");
if (engineFiles(appClientDir).length === 0) {
  const sourceDir = join(root, "node_modules", ".prisma", "client");
  const engines = engineFiles(sourceDir);
  if (engines.length === 0) {
    throw new Error(
      "No encuentro el motor SQLite de Prisma. Ejecuta prisma generate.",
    );
  }
  mkdirSync(appClientDir, { recursive: true });
  for (const name of engines) {
    copyFileSync(join(sourceDir, name), join(appClientDir, name));
    console.log(`Motor de Prisma copiado: ${name}`);
  }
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
