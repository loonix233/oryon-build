import { ImageResponse } from "next/og";

const size = { width: 1200, height: 630 };

function text(value: string | null, fallback: string, max: number): string {
  return (value?.trim() || fallback).slice(0, max);
}

/** Imagen OG compartida por las páginas SEO, precios y descargas. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const iconUrl = new URL("/icon-192.png", request.url).toString();
  const eyebrow = text(params.get("eyebrow"), "Oryon", 48);
  const title = text(params.get("title"), "Backtesting honesto", 120);
  const subtitle = text(
    params.get("subtitle"),
    "Motor determinista, costes reales y límites explícitos.",
    220,
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#f6f1e7",
          color: "#17150f",
          padding: "64px 72px",
          fontFamily: "Georgia, 'Times New Roman', serif",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            right: -140,
            top: -160,
            width: 520,
            height: 520,
            borderRadius: 999,
            background: "rgba(28, 74, 58, 0.08)",
          }}
        />
        <div
          style={{
            position: "absolute",
            right: 40,
            bottom: -120,
            width: 360,
            height: 360,
            borderRadius: 999,
            background: "rgba(176, 141, 74, 0.10)",
          }}
        />

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              fontFamily: "monospace",
              fontSize: 20,
              letterSpacing: 5,
              textTransform: "uppercase",
              color: "#1c4a3a",
            }}
          >
            <span
              style={{
                display: "flex",
                width: 34,
                height: 2,
                background: "#1c4a3a",
              }}
            />
            {eyebrow}
          </div>
          <div
            style={{
              marginTop: 34,
              fontSize: title.length > 62 ? 58 : 76,
              lineHeight: 1.02,
              letterSpacing: -2,
              maxWidth: 930,
            }}
          >
            {title}
          </div>
          <div
            style={{
              marginTop: 24,
              fontSize: 26,
              lineHeight: 1.45,
              color: "#5f5a50",
              maxWidth: 840,
              fontFamily:
                "ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif",
            }}
          >
            {subtitle}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(23,21,15,0.16)",
            paddingTop: 24,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={iconUrl}
              width={56}
              height={56}
              alt=""
              style={{ borderRadius: 999 }}
            />
            <span style={{ fontSize: 40, letterSpacing: -1 }}>Oryon</span>
            <span
              style={{
                fontFamily: "monospace",
                fontSize: 16,
                letterSpacing: 2,
                textTransform: "uppercase",
                color: "#7a7468",
              }}
            >
              estrategias · datos · ejecución
            </span>
          </div>
          <span
            style={{
              fontFamily: "monospace",
              fontSize: 16,
              letterSpacing: 2,
              textTransform: "uppercase",
              color: "#1c4a3a",
            }}
          >
            oryon-six.vercel.app
          </span>
        </div>
      </div>
    ),
    { ...size },
  );
}
