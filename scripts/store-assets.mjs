import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const icon = join(root, "public", "icon-512.png");
const out = join(root, "store", "assets");

mkdirSync(out, { recursive: true });

// 1:1 box art (300×300, obligatorio en la Store).
await sharp(icon)
  .resize(300, 300, { fit: "cover" })
  .png()
  .toFile(join(out, "boxart-300.png"));

// Póster 2:3 (720×1080, recomendado): crema + icono centrado.
const posterBg = await sharp({
  create: {
    width: 720,
    height: 1080,
    channels: 4,
    background: "#f7f4ee",
  },
})
  .png()
  .toBuffer();

const iconPoster = await sharp(icon).resize(420, 420).png().toBuffer();

const wordmark = Buffer.from(`
<svg width="720" height="120" xmlns="http://www.w3.org/2000/svg">
  <text x="360" y="80" text-anchor="middle"
    font-family="Georgia, 'Times New Roman', serif"
    font-size="64" letter-spacing="8" fill="#17150f">ORYON</text>
</svg>
`);

await sharp(posterBg)
  .composite([
    { input: iconPoster, left: 150, top: 280 },
    { input: wordmark, left: 0, top: 740 },
  ])
  .png()
  .toFile(join(out, "poster-720x1080.png"));

console.log("Assets de la Store generados en store/assets");
