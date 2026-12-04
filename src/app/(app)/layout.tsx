import type { Metadata } from "next";
import AppShell from "@/components/layout/AppShell";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Neardy",
  description: "Không gian cá nhân Neardy",
  noIndex: true,
});

export default function AppGroupLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
