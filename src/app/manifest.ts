import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Oryon — Estrategias y backtest",
    short_name: "Oryon",
    description:
      "Constructor de estrategias, backtesting determinista y monitor de trading. Forex y cripto.",
    lang: "es",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#f7f4ee",
    theme_color: "#1c4a3a",
    categories: ["finance", "productivity", "utilities"],
    icons: [
      {
        src: "/icon-192.png?v=2",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png?v=2",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-maskable-512.png?v=2",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Laboratorio",
        short_name: "Lab",
        url: "/lab",
        description: "Constructor y backtest",
      },
      {
        name: "Biblioteca",
        short_name: "Biblioteca",
        url: "/biblioteca",
        description: "Estrategias públicas",
      },
      {
        name: "Empezar en 5 pasos",
        short_name: "Empezar",
        url: "/empezar",
        description: "Asistente con plantillas",
      },
    ],
  };
}
