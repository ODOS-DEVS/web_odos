import type { Metadata, Viewport } from "next";
import { Montserrat } from "next/font/google";
import { EndedSessions } from "@/components/providers/ended-sessions";
import { QueryProvider } from "@/components/providers/query-provider";
import { ThemedToaster } from "@/components/layout/themed-toaster";
import CONFIG from "@/utils/config";
import { themeScript } from "@/libs/theme";
import "./globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(CONFIG.SITE_URL),
  applicationName: CONFIG.SITE_NAME,
  title: {
    default: `${CONFIG.SITE_NAME} — one cart, every vendor`,
    template: `%s · ${CONFIG.SITE_NAME}`,
  },
  description: CONFIG.SITE_DESCRIPTION,
  manifest: "/manifest.webmanifest",
  keywords: [
    "ODOS",
    "online marketplace Ghana",
    "local vendors",
    "multi-vendor shopping",
    "Ghana online shopping",
  ],
  category: "shopping",
  icons: {
    icon: [
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: CONFIG.SITE_NAME,
    statusBarStyle: "default",
  },
  openGraph: {
    type: "website",
    siteName: CONFIG.SITE_NAME,
    title: `${CONFIG.SITE_NAME} — one cart, every vendor`,
    description: CONFIG.SITE_DESCRIPTION,
    url: "/",
    images: [
      {
        url: "/opengraph-image.png",
        width: 837,
        height: 486,
        alt: "ODOS — one cart, every vendor",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${CONFIG.SITE_NAME} — one cart, every vendor`,
    description: CONFIG.SITE_DESCRIPTION,
    images: ["/opengraph-image.png"],
  },
};

/**
 * Browser-chrome colour (the address bar on mobile Safari and Chrome).
 *
 * These are the only hardcoded colours in the app that are allowed to be hardcoded: a `<meta
 * name="theme-color">` is read by the browser before any stylesheet is parsed, so it cannot
 * reference a CSS custom property. The literals therefore have to duplicate `--background`.
 *
 * Keep them in step with `app/globals.css`:
 *   light  --background: #fbfaf7
 *   dark   --background: #12110e
 * If they drift, the address bar and the page behind it stop matching and the seam shows when
 * the user scrolls.
 *
 * Note this keys off `prefers-color-scheme`, while the page itself keys off the `data-theme`
 * attribute set before first paint. They agree for a visitor on the system default; someone
 * who has explicitly chosen the opposite theme gets browser chrome from the other palette.
 * There is no way to express a manual override here — meta tags take one static value per
 * media query — so this is a known, accepted limit rather than an oversight.
 */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf7" },
    { media: "(prefers-color-scheme: dark)", color: "#12110e" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme is set by the inline script before hydration, so the attribute differs from the server HTML.
    <html lang="en" className={`h-full ${montserrat.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <QueryProvider>{children}</QueryProvider>
        <EndedSessions />
        <ThemedToaster />
      </body>
    </html>
  );
}
