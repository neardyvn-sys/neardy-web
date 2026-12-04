import type { Metadata } from "next";
import "./globals.css";
import { CallProvider } from "@/components/call/CallProvider";
import { AppProvider } from "@/components/providers/AppProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";

export const metadata: Metadata = {
  title: "Neardy — Tìm quanh đây",
  description: "Khám phá người xung quanh bạn với Neardy",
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
