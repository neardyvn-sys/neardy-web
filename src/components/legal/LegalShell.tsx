"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import Logo from "@/components/brand/Logo";
import AmbientBackground from "@/components/layout/AmbientBackground";

const NAV = [
  { href: "/privacy", label: "Bảo mật" },
  { href: "/terms", label: "Điều khoản" },
  { href: "/community", label: "Cộng đồng" },
  { href: "/contact", label: "Liên hệ" },
] as const;

export default function LegalShell({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: "var(--neardy-bg)", color: "var(--neardy-fg)" }}>
      <AmbientBackground />

      <nav className="relative z-10 flex items-center justify-between gap-3 px-4 sm:px-6 py-4 max-w-3xl mx-auto w-full">
        <Logo size="sm" onClick={() => { window.location.href = "/"; }} />
        <Link
          href="/"
          className="text-xs font-semibold px-3 py-2 rounded-xl"
          style={{ color: "var(--neardy-fg-secondary)" }}
        >
          Về trang chủ
        </Link>
      </nav>

      <div className="relative z-10 max-w-3xl mx-auto w-full px-4 sm:px-6 pb-4">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex-shrink-0 text-xs font-semibold px-3 py-1.5 rounded-full"
              style={{
                backgroundColor: "var(--neardy-card)",
                color: "var(--neardy-fg-secondary)",
                border: "1px solid var(--neardy-border)",
              }}
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>

      <main className="relative z-10 flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 pb-16">
        <header className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-extrabold mb-2">{title}</h1>
          <p className="text-xs" style={{ color: "var(--neardy-muted)" }}>
            Cập nhật: {updated}
          </p>
          <p
            className="text-xs mt-3 rounded-xl px-3 py-2 leading-relaxed"
            style={{
              backgroundColor: "color-mix(in srgb, var(--neardy-primary) 12%, transparent)",
              color: "var(--neardy-fg-secondary)",
              border: "1px solid color-mix(in srgb, var(--neardy-primary) 25%, transparent)",
            }}
          >
            Đây là bản mẫu dành cho Neardy. Nội dung cần được luật sư / người phụ trách pháp lý
            rà soát trước khi dùng chính thức tại Việt Nam.
          </p>
        </header>

        <article
          className="rounded-2xl px-5 sm:px-7 py-6 sm:py-8 space-y-5 text-sm leading-relaxed"
          style={{
            backgroundColor: "var(--neardy-card)",
            border: "1px solid var(--neardy-border)",
            color: "var(--neardy-fg-secondary)",
          }}
        >
          {children}
        </article>
      </main>

      <footer className="relative z-10 text-center pb-8 text-xs space-y-2" style={{ color: "var(--neardy-muted-2)" }}>
        <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 px-4">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="hover:underline" style={{ color: "var(--neardy-muted)" }}>
              {item.label}
            </Link>
          ))}
        </div>
        <p>© 2026 Neardy · neardy.vn</p>
      </footer>
    </div>
  );
}

export function LegalH2({ children }: { children: ReactNode }) {
  return (
    <h2 className="text-base font-extrabold pt-2" style={{ color: "var(--neardy-fg)" }}>
      {children}
    </h2>
  );
}

export function LegalList({ items }: { items: string[] }) {
  return (
    <ul className="list-disc pl-5 space-y-1.5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
