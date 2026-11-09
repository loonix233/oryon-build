import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo/metadata";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/api/og"],
        disallow: [
          "/api/",
          "/dashboard",
          "/monitor",
          "/diario",
          "/integraciones",
          "/operador",
          "/operar",
          "/copy",
          "/strategies",
          "/cuenta",
          "/bot",
          "/riesgo",
          "/cartera",
          "/ejecucion",
          "/login",
          "/register",
          "/recuperar",
          "/verificar",
          "/offline",
          "/s/",
        ],
      },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
    host: siteUrl(),
  };
}
