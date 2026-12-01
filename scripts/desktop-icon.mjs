import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "public", "icon-512.png");
const outputDir = join(root, "desktop", "build");

mkdirSync(outputDir, { recursive: true });

// electron-builder pide 1024×1024 para macOS y al menos 512 para Linux.
await sharp(source)
  .resize(1024, 1024, { kernel: "lanczos3", fit: "cover" })
  .png({ compressionLevel: 9 })
  .toFile(join(outputDir, "icon.png"));

console.log("desktop/build/icon.png listo (1024×1024)");
