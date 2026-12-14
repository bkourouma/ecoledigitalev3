import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "react-day-picker/dist/style.css";
import "../styles/antd.css";
import "../styles/print.css";
import { Providers } from "./providers";
import ChunkErrorBoundary from "../components/ChunkErrorBoundary";
import { catalogScriptPath } from "../platform/i18n/catalogs.server";
import { LOCALE_HTML_LANG, getDirection } from "../platform/i18n/config";
import { getRequestLocale } from "../platform/i18n/server";

/**
 * Inter est servie depuis le dépôt plutôt que depuis `next/font/google` : ce
 * dernier télécharge le fichier depuis fonts.gstatic.com **à la compilation**,
 * et une coupure réseau y fait échouer le build entier.
 *
 * Le fichier est la police variable (100→900) du sous-ensemble `latin`, soit
 * exactement la couverture de l'ancienne configuration `subsets: ["latin"]`.
 * Pour couvrir davantage de glyphes (latin-ext), télécharger le woff2
 * correspondant sur fonts.googleapis.com et l'ajouter à `src`.
 */
const inter = localFont({
  src: "./fonts/inter-latin-variable.woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
  variable: "--font-inter",
  // Repli aligné sur celui que générait next/font/google, pour limiter le
  // décalage de mise en page pendant le chargement.
  fallback: ["system-ui", "Segoe UI", "Tahoma", "Noto Sans Arabic", "Helvetica Neue", "Arial", "sans-serif"],
});

export const metadata: Metadata = {
  title: "EcoleDigitale",
  description: "Plateforme éducative numérique multi-tenant",
  // PWA : manifeste et icônes (public/manifest.webmanifest, public/icons) ; service worker : public/sw.js.
  manifest: "/manifest.webmanifest",
  applicationName: "EcoleDigitale",
  appleWebApp: { capable: true, title: "EcoleDigitale", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#2563eb",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Langue : cookie de langue, sinon Accept-Language, sinon français. L'arabe s'écrit de droite à gauche.
  const locale = await getRequestLocale();
  // Le français est embarqué dans l'application ; le catalogue d'une autre langue est chargé ici, par un script
  // volontairement bloquant : il doit s'exécuter avant l'hydratation, qui lit les traductions de façon synchrone.
  // S'il ne peut pas être chargé, la page s'affiche en français.
  const catalog = catalogScriptPath(locale);
  return (
    <html lang={LOCALE_HTML_LANG[locale]} dir={getDirection(locale)} suppressHydrationWarning className="h-full overflow-hidden">
      <head>
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        {catalog ? <script src={catalog} /> : null}
      </head>
      <body className={`${inter.className} bg-background text-foreground antialiased overflow-x-hidden h-full overflow-y-hidden`} suppressHydrationWarning>
        <ChunkErrorBoundary>
          <Providers locale={locale}>{children}</Providers>
        </ChunkErrorBoundary>
      </body>
    </html>
  );
}

