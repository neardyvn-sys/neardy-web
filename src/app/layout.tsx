import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CallProvider } from "@/components/call/CallProvider";
import { AppProvider } from "@/components/providers/AppProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { buildMetadata, SITE_NAME } from "@/lib/seo";

export const metadata: Metadata = {
  ...buildMetadata(),
  title: {
    default: buildMetadata().title as string,
    template: `%s | ${SITE_NAME}`,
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
    <html lang="vi" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="antialiased">
        <ThemeProvider>
          <AppProvider>
            <CallProvider>{children}</CallProvider>
          </AppProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
