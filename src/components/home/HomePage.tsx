"use client";

import Link from "next/link";
import Logo from "@/components/brand/Logo";
import AmbientBackground from "@/components/layout/AmbientBackground";
import InstallPWA from "@/components/pwa/InstallPWA";
import { FEATURES } from "@/lib/constants";
import { XMAS_ENABLED } from "@/lib/seasonal";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: "var(--neardy-bg)", color: "var(--neardy-fg)" }}>
      <AmbientBackground />

      <nav className="relative z-10 flex items-center justify-between gap-3 px-4 sm:px-6 py-4 sm:py-5 max-w-4xl mx-auto w-full min-w-0">
        <div className="min-w-0 flex-shrink">
          <Logo size="sm" className="sm:hidden" />
          <Logo size="md" className="hidden sm:flex" />
        </div>
        <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
          <Link
            href="/login"
            className="text-xs sm:text-sm font-semibold px-2.5 sm:px-4 py-2 rounded-xl transition-colors whitespace-nowrap"
            style={{ color: "var(--neardy-fg-secondary)" }}
          >
            Đăng nhập
          </Link>
          <Link
            href="/register"
            className="text-xs sm:text-sm font-semibold px-3 sm:px-5 py-2 rounded-xl transition-all whitespace-nowrap"
            style={{ backgroundColor: "var(--neardy-primary)", color: "#fff" }}
          >
            Thử ngay
          </Link>
        </div>
      </nav>

      <section className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-6 py-16">
        <div className="relative w-44 h-44 flex items-center justify-center mb-10">
          {/* Expanding radar rings */}
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="radar-ring absolute rounded-full border"
              style={{
                width: "132px",
                height: "132px",
                borderColor: "rgba(108,99,255,0.45)",
                animationDelay: `${i * 1.05}s`,
              }}
            />
          ))}
          {/* Soft static guides */}
          {[1, 2, 3].map((i) => (
            <div
              key={`guide-${i}`}
              className="absolute rounded-full border pointer-events-none"
              style={{
                width: `${i * 44}px`,
                height: `${i * 44}px`,
                borderColor: `rgba(108,99,255,${0.22 - i * 0.04})`,
              }}
            />
          ))}
          {/* Sweep beam */}
          <div
            className="radar-sweep absolute inset-0 rounded-full pointer-events-none"
            style={{
              background:
                "conic-gradient(from 0deg, transparent 0deg, rgba(108,99,255,0.22) 40deg, transparent 75deg)",
              maskImage: "radial-gradient(circle, transparent 18%, black 19%, black 68%, transparent 69%)",
              WebkitMaskImage:
                "radial-gradient(circle, transparent 18%, black 19%, black 68%, transparent 69%)",
            }}
            aria-hidden
          />
          {/* Nearby dots — Noel icons khi XMAS_ENABLED */}
          {XMAS_ENABLED
            ? (
                [
                  { top: "16%", left: "64%", delay: "0s", icon: "🎅", label: "Ông già Noel" },
                  { top: "54%", left: "72%", delay: "0.45s", icon: "🦌", label: "Tuần lộc" },
                  { top: "68%", left: "34%", delay: "0.9s", icon: "🎄", label: "Cây thông" },
                  { top: "26%", left: "18%", delay: "1.3s", icon: "🎁", label: "Quà" },
                ] as const
              ).map((dot, i) => (
                <span
                  key={i}
                  className="float-dot absolute text-[15px] leading-none select-none drop-shadow-sm"
                  style={{ top: dot.top, left: dot.left, animationDelay: dot.delay }}
                  role="img"
                  aria-label={dot.label}
                >
                  {dot.icon}
                </span>
              ))
            : (
                [
                  { top: "18%", left: "66%", color: "var(--neardy-primary)", delay: "0s" },
                  { top: "56%", left: "74%", color: "var(--neardy-accent)", delay: "0.45s" },
                  { top: "70%", left: "36%", color: "#a78bfa", delay: "0.9s" },
                  { top: "28%", left: "20%", color: "var(--neardy-accent)", delay: "1.3s" },
                ] as const
              ).map((dot, i) => (
                <div
                  key={i}
                  className="float-dot absolute w-3 h-3 rounded-full"
                  style={{
                    top: dot.top,
                    left: dot.left,
                    backgroundColor: dot.color,
                    boxShadow: `0 0 10px ${dot.color}`,
                    animationDelay: dot.delay,
                  }}
                />
              ))}
          {/* Center pin */}
          <div
            className="pin-breathe relative z-10 w-9 h-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: XMAS_ENABLED ? "#e11d48" : "var(--neardy-primary)" }}
          >
            <svg width="15" height="15" fill="white" viewBox="0 0 24 24">
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
            </svg>
          </div>
        </div>

        <h1 className="text-4xl sm:text-5xl font-extrabold leading-tight mb-4 max-w-xl">
          Tìm quanh đây —{" "}
          <span
            style={{
              background: "linear-gradient(135deg, var(--neardy-primary), var(--neardy-accent))",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            kết nối gần bạn
          </span>
        </h1>
        <p className="text-base max-w-md mb-10" style={{ color: "var(--neardy-fg-secondary)" }}>
          Neardy giúp bạn <strong style={{ color: "var(--neardy-fg)" }}>tìm quanh đây</strong> những
          người đang ở gần — nhắn tin, kết bạn và gặp gỡ theo khoảng cách gần bạn.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          <Link
            href="/register"
            className="w-full sm:w-auto px-8 py-3.5 rounded-2xl font-bold text-sm transition-all"
            style={{
              background: "linear-gradient(135deg, var(--neardy-primary), #5b54e8)",
              color: "#fff",
              boxShadow: "0 8px 32px rgba(108,99,255,0.35)",
            }}
          >
            Bắt đầu miễn phí →
          </Link>
          <Link
            href="/login"
            className="w-full sm:w-auto px-8 py-3.5 rounded-2xl font-bold text-sm transition-all"
            style={{ backgroundColor: "var(--neardy-card)", color: "var(--neardy-fg-secondary)", border: "1px solid var(--neardy-border)" }}
          >
            Đã có tài khoản
          </Link>
        </div>
      </section>

      <section className="relative z-10 px-6 pb-12 max-w-4xl mx-auto w-full">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="rounded-2xl p-5"
              style={{ backgroundColor: "var(--neardy-card)", border: "1px solid var(--neardy-border)" }}
            >
              <span className="text-2xl mb-3 block">{f.icon}</span>
              <h3 className="font-bold text-sm mb-1" style={{ color: "var(--neardy-fg)" }}>
                {f.title}
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: "var(--neardy-muted)" }}>
                {f.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section
        className="relative z-10 px-6 pb-16 max-w-3xl mx-auto w-full"
        aria-labelledby="seo-about-heading"
      >
        <div className="text-center mb-10">
          <p
            className="text-[11px] font-bold tracking-[0.2em] uppercase mb-3"
            style={{ color: "var(--neardy-primary-soft)" }}
          >
            Neardy khác gì
          </p>
          <h2
            id="seo-about-heading"
            className="text-2xl sm:text-3xl font-extrabold leading-snug mb-3"
            style={{ color: "var(--neardy-fg)" }}
          >
            Vì sao chọn Neardy
            <br className="hidden sm:block" /> để tìm quanh đây?
          </h2>
          <p className="text-sm max-w-md mx-auto" style={{ color: "var(--neardy-muted)" }}>
            Ba lý do ngắn — đủ để bắt đầu kết nối người thật quanh bạn.
          </p>
        </div>

        <ol className="relative space-y-0">
          {/* vertical guide line */}
          <span
            className="absolute left-[19px] top-3 bottom-3 w-px hidden sm:block"
            style={{
              background:
                "linear-gradient(to bottom, var(--neardy-primary), var(--neardy-accent), transparent)",
              opacity: 0.45,
            }}
            aria-hidden
          />
          {[
            {
              n: "01",
              title: "Theo khoảng cách gần bạn",
              body: "Thấy người đang ở gần theo khoảng cách ước lượng — làm quen nhanh trong khu phố, trường học hay chỗ làm. Không hiện tọa độ chính xác.",
            },
            {
              n: "02",
              title: "Chat & gọi với người gần bạn",
              body: "Nhắn tin, gọi audio/video và mở rộng vòng kết nối quanh nơi bạn sống — không chỉ lướt hồ sơ xa xôi.",
            },
            {
              n: "03",
              title: "Gần gũi & có kiểm soát",
              body: "Lọc khoảng cách, hiện người online, ưu tiên kết nối thật với trải nghiệm an toàn hơn.",
            },
          ].map((item, i) => (
            <li
              key={item.n}
              className="relative flex gap-4 sm:gap-5 py-5 sm:py-6 slide-up"
              style={{
                animationDelay: `${0.08 * i}s`,
                borderBottom:
                  i < 2 ? "1px solid color-mix(in srgb, var(--neardy-border) 80%, transparent)" : "none",
              }}
            >
              <div
                className="relative z-10 flex-shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center text-[11px] font-extrabold tracking-wide"
                style={{
                  background:
                    "linear-gradient(145deg, color-mix(in srgb, var(--neardy-primary) 28%, transparent), color-mix(in srgb, var(--neardy-accent) 12%, transparent))",
                  color: "var(--neardy-primary-soft)",
                  border: "1px solid color-mix(in srgb, var(--neardy-primary) 35%, transparent)",
                }}
              >
                {item.n}
              </div>
              <div className="min-w-0 pt-0.5">
                <h3 className="text-base font-extrabold mb-1.5" style={{ color: "var(--neardy-fg)" }}>
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: "var(--neardy-fg-secondary)" }}>
                  {item.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="relative z-10 px-6 pb-16 max-w-4xl mx-auto w-full">
        <InstallPWA variant="section" />
      </div>

      <footer className="relative z-10 text-center pb-8 text-xs space-y-2" style={{ color: "var(--neardy-muted-2)" }}>
        <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 px-4">
          <Link href="/privacy" className="hover:underline" style={{ color: "var(--neardy-muted)" }}>
            Bảo mật
          </Link>
          <Link href="/terms" className="hover:underline" style={{ color: "var(--neardy-muted)" }}>
            Điều khoản
          </Link>
          <Link href="/community" className="hover:underline" style={{ color: "var(--neardy-muted)" }}>
            Cộng đồng
          </Link>
          <Link href="/contact" className="hover:underline" style={{ color: "var(--neardy-muted)" }}>
            Liên hệ
          </Link>
        </div>
        <p>© 2026 Neardy · Tìm quanh đây · Kết nối gần bạn · neardy.vn</p>
      </footer>
    </div>
  );
}
