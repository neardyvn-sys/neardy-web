import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CallProvider } from "@/components/call/CallProvider";
import { PwaRegister } from "@/components/pwa/PwaRegister";
import { AppProvider } from "@/components/providers/AppProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import ChristmasEffects from "@/components/seasonal/ChristmasEffects";
import { buildMetadata, SITE_NAME, SITE_URL } from "@/lib/seo";
import { XMAS_ENABLED } from "@/lib/seasonal";

export const metadata: Metadata = {
  ...buildMetadata(),
  title: {
    default: buildMetadata().title as string,
    template: `%s | ${SITE_NAME}`,
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: SITE_NAME,
  },
  applicationName: SITE_NAME,
  metadataBase: new URL(SITE_URL),
  formatDetection: { telephone: false },
  other: {
    "mobile-web-app-capable": "yes",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0a0c14" },
    { media: "(prefers-color-scheme: light)", color: "#f3f5fb" },
  ],
  width: "device-width",
  initialScale: 1,
};

const themeBootScript = `
(function(){
  try {
    var t = localStorage.getItem('neardy_theme');
    if (t !== 'light' && t !== 'dark') t = 'dark';
    document.documentElement.dataset.theme = t;
    document.documentElement.style.colorScheme = t;
  } catch (e) {}
})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning data-xmas={XMAS_ENABLED ? "1" : undefined}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="antialiased">
        <ThemeProvider>
          <AppProvider>
            <CallProvider>
              <PwaRegister />
              <ChristmasEffects />
              {children}
            </CallProvider>
          </AppProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
