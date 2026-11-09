import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { CookieNotice } from "@/components/CookieNotice";
import { GoogleAdsense } from "@/components/GoogleAdsense";
import { I18nProvider } from "@/components/I18nProvider";
import { PwaRegister } from "@/components/PwaRegister";
import { dictionaryFor } from "@/lib/i18n/dictionaries";
import { getLocale, getT } from "@/lib/i18n/server";
import { siteUrl } from "@/lib/seo/metadata";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const serif = Instrument_Serif({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

// La cabecera lee la cookie de idioma: la ruta espera a la petición.
export const instant = false;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1c4a3a",
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    applicationName: "Oryon",
    metadataBase: new URL(siteUrl()),
    title: {
      default: "Oryon",
      template: "%s · Oryon",
    },
    description: t(
      "Constructor de estrategias con IA y laboratorio de backtesting determinista para forex y cripto.",
    ),
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [
        { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
      shortcut: "/icon-192.png",
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "Oryon",
    },
    formatDetection: { telephone: false },
  };
}

/** Aplica el tema guardado antes del primer pintado para evitar el destello. */
const THEME_SCRIPT = `(function(){try{var v=localStorage.getItem('oryon-theme')||'system';var dark=v==='dark'||(v==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=dark?'dark':'light';}catch(e){}})();`;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const messages = dictionaryFor(locale);

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${serif.variable} h-full`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-[100dvh] flex flex-col bg-paper font-sans text-ink">
        <PwaRegister />
        <I18nProvider locale={locale} messages={messages}>
          {children}
          <GoogleAdsense />
          <CookieNotice />
        </I18nProvider>
      </body>
    </html>
  );
}
