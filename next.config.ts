import type { NextConfig } from "next";

/**
 * En Vercel se compila con la salida normal. La app de escritorio necesita
 * `standalone` para llevarse consigo el servidor y solo las dependencias que
 * usa de verdad: `scripts/desktop-build.mjs` activa ORYON_DESKTOP_BUILD=1.
 */
const desktopBuild = process.env.ORYON_DESKTOP_BUILD === "1";

const nextConfig: NextConfig = {
  output: desktopBuild ? "standalone" : undefined,
  // GramJS usa websockets y crypto de Node: se queda fuera del bundle.
  serverExternalPackages: ["telegram"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
