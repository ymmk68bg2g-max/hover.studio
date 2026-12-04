import type { Metadata } from "next";
import "./globals.css";
import { ScrollRestoration } from "./scroll-restoration";
import { SitePageEnd } from "./site-page-end";
import { getRequestIndexing, getRequestLocale } from "./request-locale";
import { SITE_ORIGIN } from "./site-config";
import { FloatingTelegram } from "./floating-telegram";
import { META_PIXEL_BOOTSTRAP, META_PIXEL_NOSCRIPT } from "./meta-pixel-config";
import { MetaPixelPageViews } from "./meta-pixel";
import { IpadViewportDiagnostic } from "./ipad-viewport-diagnostic";

export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: new URL(SITE_ORIGIN),
    title: "HOVER.STUDIO",
    description: "Independent digital studio for ambitious businesses.",
    robots: await getRequestIndexing(),
    icons: {
      icon: "/favicon.svg?v=3",
      shortcut: "/favicon.svg?v=3",
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const fallbackLocale = await getRequestLocale();
  return (
    <html lang={fallbackLocale === "ua" ? "uk" : "en"} suppressHydrationWarning>
      <head>
        {/* Google tag (gtag.js): one server-rendered installation for every language version. */}
        <script
          id="google-ads-loader"
          async
          src="https://www.googletagmanager.com/gtag/js?id=AW-18530491505"
        />
        <script
          id="google-ads-tag"
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());

gtag('config', 'AW-18530491505');`,
          }}
        />
        <script id="meta-pixel-tag" dangerouslySetInnerHTML={{ __html: META_PIXEL_BOOTSTRAP }} />
      </head>
      <body className="antialiased">
        <noscript dangerouslySetInnerHTML={{ __html: META_PIXEL_NOSCRIPT }} />
        <MetaPixelPageViews />
        <ScrollRestoration />
        {children}
        <SitePageEnd fallbackLocale={fallbackLocale} />
        <FloatingTelegram fallbackLocale={fallbackLocale} />
        <IpadViewportDiagnostic />
      </body>
    </html>
  );
}
