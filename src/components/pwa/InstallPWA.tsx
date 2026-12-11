"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  IOS_INSTALL_DISMISS_KEY,
  detectInstallPlatform,
  isIosSafari,
  isStandaloneDisplay,
  type BeforeInstallPromptEvent,
} from "@/lib/pwa";

type Variant = "section" | "banner" | "button";

export default function InstallPWA({
  variant = "section",
  className = "",
}: {
  variant?: Variant;
  className?: string;
}) {
  const [platform, setPlatform] = useState<"ios" | "android" | "desktop">("desktop");
  const [installed, setInstalled] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [bannerHidden, setBannerHidden] = useState(true);
  const [iosSafari, setIosSafari] = useState(false);

  useEffect(() => {
    setPlatform(detectInstallPlatform());
    setInstalled(isStandaloneDisplay());
    setIosSafari(isIosSafari());
    try {
      setBannerHidden(localStorage.getItem(IOS_INSTALL_DISMISS_KEY) === "1");
    } catch {
      setBannerHidden(false);
    }

    const onBip = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
      setNotice("Đã thêm Neardy vào màn hình chính.");
    };
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismissBanner = () => {
    setBannerHidden(true);
    try {
      localStorage.setItem(IOS_INSTALL_DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  };

  const installNative = useCallback(async () => {
    setNotice("");
    if (!deferred) {
      if (platform === "android") {
        setNotice("Mở menu Chrome (⋮) → Cài đặt ứng dụng.");
      }
      return;
    }
    setBusy(true);
    try {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      setNotice(choice.outcome === "accepted" ? "Đang thêm Neardy…" : "Bạn đã hủy cài đặt.");
      setDeferred(null);
    } catch {
      setNotice("Không mở được hộp thoại cài. Thử menu trình duyệt.");
    } finally {
      setBusy(false);
    }
  }, [deferred, platform]);

  if (installed) {
    if (variant === "banner") return null;
    if (variant === "button") {
      return (
        <span className={`text-xs ${className}`} style={{ color: "var(--neardy-muted)" }}>
          Đã cài trên thiết bị này
        </span>
      );
    }
    return (
      <div
        className={`rounded-3xl px-5 py-6 text-center ${className}`}
        style={{ backgroundColor: "var(--neardy-card)", border: "1px solid var(--neardy-border)" }}
      >
        <p className="text-sm font-semibold" style={{ color: "var(--neardy-fg)" }}>
          Neardy đã được cài trên thiết bị này
        </p>
        <p className="text-xs mt-1" style={{ color: "var(--neardy-muted)" }}>
          Mở từ icon trên màn hình chính để dùng như ứng dụng.
        </p>
      </div>
    );
  }

  const iosGuide =
    showIosGuide && typeof document !== "undefined"
      ? createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-6"
            style={{ backgroundColor: "rgba(5, 7, 14, 0.65)" }}
            role="dialog"
            aria-modal="true"
            aria-label="Hướng dẫn cài trên iPhone"
            onClick={() => setShowIosGuide(false)}
          >
            <div
              className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl px-6 pt-5 pb-8 shadow-2xl"
              style={{
                backgroundColor: "var(--neardy-card)",
                border: "1px solid var(--neardy-border)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-extrabold" style={{ color: "var(--neardy-fg)" }}>
                  Thêm Neardy vào Màn hình chính
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIosGuide(false)}
                  className="text-xs font-semibold"
                  style={{ color: "var(--neardy-muted)" }}
                >
                  Đóng
                </button>
              </div>
              <ol className="space-y-3 text-sm" style={{ color: "var(--neardy-fg-secondary)" }}>
                <li>
                  <strong style={{ color: "var(--neardy-fg)" }}>1.</strong> Mở Neardy bằng{" "}
                  <strong style={{ color: "var(--neardy-fg)" }}>Safari</strong>
                  {!iosSafari ? " (đang không phải Safari)" : ""}.
                </li>
                <li>
                  <strong style={{ color: "var(--neardy-fg)" }}>2.</strong> Chạm nút{" "}
                  <strong style={{ color: "var(--neardy-fg)" }}>Chia sẻ</strong> (ô có mũi tên lên).
                </li>
                <li>
                  <strong style={{ color: "var(--neardy-fg)" }}>3.</strong> Chọn{" "}
                  <strong style={{ color: "var(--neardy-fg)" }}>Thêm vào Màn hình chính</strong>.
                </li>
                <li>
                  <strong style={{ color: "var(--neardy-fg)" }}>4.</strong> Chạm{" "}
                  <strong style={{ color: "var(--neardy-fg)" }}>Thêm</strong>.
                </li>
              </ol>
            </div>
          </div>,
          document.body,
        )
      : null;

  if (variant === "banner") {
    const showIosBanner = platform === "ios" && !bannerHidden;
    const showAndroidBanner = (platform === "android" || platform === "desktop") && !!deferred && !bannerHidden;
    if (!showIosBanner && !showAndroidBanner) return null;

    return (
      <>
        <div
          className={`fixed bottom-20 left-1/2 z-[85] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 rounded-2xl px-4 py-3 shadow-lg ${className}`}
          style={{ backgroundColor: "var(--neardy-card-2)", border: "1px solid var(--neardy-border)" }}
        >
          <div className="flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold" style={{ color: "var(--neardy-fg)" }}>
                {platform === "ios" ? "Thêm Neardy vào Màn hình chính" : "Cài đặt Neardy"}
              </p>
              <p className="text-xs mt-0.5" style={{ color: "var(--neardy-muted)" }}>
                {platform === "ios"
                  ? "Dùng như app trên iPhone / iPad (qua Safari)."
                  : "Cài nhanh để mở như ứng dụng."}
              </p>
            </div>
            <button type="button" onClick={dismissBanner} className="text-xs flex-shrink-0" style={{ color: "var(--neardy-muted-2)" }}>
              Đóng
            </button>
          </div>
          <div className="flex gap-2 mt-3">
            <button
              type="button"
              onClick={() => (platform === "ios" ? setShowIosGuide(true) : void installNative())}
              className="flex-1 text-xs font-bold py-2.5 rounded-xl"
              style={{ backgroundColor: "var(--neardy-primary)", color: "#fff" }}
              disabled={busy}
            >
              {platform === "ios" ? "Xem hướng dẫn" : busy ? "Đang mở…" : "Cài Neardy"}
            </button>
          </div>
        </div>
        {iosGuide}
      </>
    );
  }

  if (variant === "button") {
    return (
      <>
        <button
          type="button"
          onClick={() => (platform === "ios" ? setShowIosGuide(true) : void installNative())}
          disabled={busy}
          className={`text-sm font-semibold px-4 py-2 rounded-xl ${className}`}
          style={{ backgroundColor: "var(--neardy-secondary)", color: "var(--neardy-primary-soft)" }}
        >
          {platform === "ios" ? "Thêm vào Màn hình chính" : busy ? "Đang mở…" : "Cài đặt Neardy"}
        </button>
        {iosGuide}
      </>
    );
  }

  // section (homepage) — panel nổi, 2 CTA rõ
  return (
    <section className={`relative z-10 ${className}`} aria-labelledby="install-heading">
      <div
        className="relative overflow-hidden rounded-3xl px-5 py-8 sm:px-8 sm:py-10"
        style={{
          background:
            "linear-gradient(160deg, color-mix(in srgb, var(--neardy-primary) 18%, var(--neardy-card)), color-mix(in srgb, var(--neardy-accent) 8%, var(--neardy-bg-elevated, var(--neardy-card))))",
          border: "1px solid color-mix(in srgb, var(--neardy-primary) 40%, var(--neardy-border))",
          boxShadow:
            "0 0 0 1px color-mix(in srgb, var(--neardy-primary) 12%, transparent), 0 18px 48px rgba(108,99,255,0.18)",
        }}
      >
        <div
          className="pointer-events-none absolute -top-16 right-0 w-56 h-56 rounded-full opacity-50"
          style={{
            background: "radial-gradient(circle, color-mix(in srgb, var(--neardy-primary) 35%, transparent), transparent 70%)",
          }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-20 -left-10 w-48 h-48 rounded-full opacity-40"
          style={{
            background: "radial-gradient(circle, color-mix(in srgb, var(--neardy-accent) 28%, transparent), transparent 70%)",
          }}
          aria-hidden
        />

        <div className="relative text-center mb-6 sm:mb-7">
          <p
            className="text-[11px] font-bold tracking-[0.18em] uppercase mb-2"
            style={{ color: "var(--neardy-primary-soft)" }}
          >
            Ứng dụng trên máy
          </p>
          <h2
            id="install-heading"
            className="text-2xl sm:text-3xl font-extrabold leading-snug mb-2"
            style={{ color: "var(--neardy-fg)" }}
          >
            Cài Neardy vào máy
          </h2>
          <p className="text-sm max-w-sm mx-auto" style={{ color: "var(--neardy-fg-secondary)" }}>
            Mở nhanh như app — không cần App Store hay CH Play.
          </p>
        </div>

        <div className="relative flex flex-col sm:flex-row items-stretch justify-center gap-3 max-w-xl mx-auto">
          <InstallBadge
            label="Cài trên"
            title="iPhone / iPad"
            onClick={() => setShowIosGuide(true)}
            icon={
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M16.7 12.6c0-2.1 1.7-3.1 1.8-3.2-1-1.4-2.5-1.6-3-1.7-1.3-.1-2.5.8-3.1.8-.7 0-1.7-.7-2.8-.7-1.4 0-2.8.9-3.5 2.2-1.5 2.6-.4 6.4 1.1 8.5.7 1 1.6 2.2 2.7 2.1 1.1 0 1.5-.7 2.8-.7s1.7.7 2.8.7c1.2 0 1.9-1 2.6-2 .8-1.2 1.1-2.3 1.1-2.4-.1 0-2.1-.8-2.1-3.6zM14.5 6.3c.6-.7 1-1.7.9-2.7-0.9.1-1.9.6-2.5 1.3-.6.6-1.1 1.6-1 2.6 1 .1 1.9-.5 2.6-1.2z" />
              </svg>
            }
          />
          <InstallBadge
            label="Cài trên"
            title={busy ? "Đang mở…" : "Android"}
            disabled={busy}
            onClick={() => void installNative()}
            icon={
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path
                  d="M17.6 9.5 20 5.3l-1.7-1-2.5 4.3A9.4 9.4 0 0 0 8.2 8.6L5.7 4.3 4 5.3l2.4 4.2A8.9 8.9 0 0 0 3 16.5h18a8.9 8.9 0 0 0-3.4-7z"
                  fill="currentColor"
                />
                <circle cx="8.2" cy="13.8" r="1.1" fill="var(--neardy-bg)" />
                <circle cx="15.8" cy="13.8" r="1.1" fill="var(--neardy-bg)" />
              </svg>
            }
          />
        </div>

        {notice ? (
          <p className="relative text-xs text-center mt-4" style={{ color: "var(--neardy-primary-soft)" }} role="status">
            {notice}
          </p>
        ) : null}
      </div>

      {iosGuide}
    </section>
  );
}

function InstallBadge({
  label,
  title,
  icon,
  onClick,
  disabled,
}: {
  label: string;
  title: string;
  icon: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="group flex-1 flex items-center gap-3.5 rounded-2xl px-4 py-4 text-left transition-all hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-55 disabled:hover:translate-y-0"
      style={{
        backgroundColor: "var(--neardy-bg)",
        border: "1px solid color-mix(in srgb, var(--neardy-primary) 45%, var(--neardy-border))",
        boxShadow: "0 8px 28px rgba(108,99,255,0.16)",
      }}
    >
      <span
        className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105"
        style={{
          background: "linear-gradient(145deg, var(--neardy-primary), color-mix(in srgb, var(--neardy-accent) 70%, var(--neardy-primary)))",
          color: "#fff",
          boxShadow: "0 6px 18px rgba(108,99,255,0.4)",
        }}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-medium" style={{ color: "var(--neardy-muted)" }}>
          {label}
        </span>
        <span className="block text-base font-extrabold tracking-tight" style={{ color: "var(--neardy-fg)" }}>
          {title}
        </span>
      </span>
      <span className="text-lg font-bold flex-shrink-0" style={{ color: "var(--neardy-primary-soft)" }} aria-hidden>
        →
      </span>
    </button>
  );
}
